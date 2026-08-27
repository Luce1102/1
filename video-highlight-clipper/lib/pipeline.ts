import fs from "node:fs";
import path from "node:path";
import { v4 as uuidv4 } from "uuid";
import type { HighlightClip } from "./types";
import { getJob, updateJob } from "./jobStore";
import { uploadDir, clipsDir, ensureDir } from "./storage";
import {
  getVideoDurationSec,
  extractAudioWav,
  detectSceneChanges,
  cutClip,
  extractAudioSegment,
  type SceneChange,
} from "./ffmpeg";
import { computeEnergyProfile } from "./audioAnalysis";
import { detectHighlightCandidates, type Candidate } from "./highlightDetector";
import { isAIAvailable, transcribeSegment, judgeHighlight } from "./openaiJudge";
import { formatTime } from "./format";

async function mapWithConcurrency<T, R>(
  items: T[],
  concurrency: number,
  fn: (item: T, idx: number) => Promise<R>
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;
  async function worker() {
    for (;;) {
      const i = next++;
      if (i >= items.length) return;
      results[i] = await fn(items[i], i);
    }
  }
  const workers = Array.from({ length: Math.max(1, Math.min(concurrency, items.length)) }, () =>
    worker()
  );
  await Promise.all(workers);
  return results;
}

interface ScoredCandidate {
  candidate: Candidate;
  finalScore: number;
  title: string;
  reason?: string;
  transcript?: string;
  aiScore?: number;
}

export async function runPipeline(jobId: string, videoPath: string): Promise<void> {
  const job = getJob(jobId);
  if (!job) return;

  const workDir = uploadDir(jobId);

  try {
    updateJob(jobId, { status: "processing", stage: "動画情報を取得中...", progress: 5 });
    const duration = await getVideoDurationSec(videoPath);
    updateJob(jobId, { videoDurationSec: duration });

    if (duration < job.options.minClipSec) {
      throw new Error("動画が短すぎます。最小クリップ長より短い動画は処理できません。");
    }

    const wavPath = path.join(workDir, "audio.wav");

    updateJob(jobId, { stage: "音声を抽出中...", progress: 15 });
    await extractAudioWav(videoPath, wavPath);

    updateJob(jobId, { stage: "音量の変化を解析中...", progress: 30 });
    const energyPoints = computeEnergyProfile(wavPath, 0.5);

    updateJob(jobId, { stage: "シーンの切り替わりを解析中...", progress: 45 });
    let sceneChanges: SceneChange[] = [];
    try {
      sceneChanges = await detectSceneChanges(videoPath);
    } catch {
      sceneChanges = [];
    }

    updateJob(jobId, { stage: "盛り上がり候補を抽出中...", progress: 55 });
    const candidates = detectHighlightCandidates(energyPoints, sceneChanges, {
      videoDurationSec: duration,
      numClips: job.options.numClips,
      minClipSec: job.options.minClipSec,
      maxClipSec: job.options.maxClipSec,
    });

    if (candidates.length === 0) {
      throw new Error(
        "盛り上がっている区間を検出できませんでした。動画に十分な音量変化がない可能性があります。"
      );
    }

    const useAI = job.options.useAI && isAIAvailable();
    const warning =
      job.options.useAI && !isAIAvailable()
        ? "OPENAI_API_KEYが未設定のため、AI判定はスキップし特徴量ベースの検出のみで結果を生成しました。"
        : undefined;

    let scored: ScoredCandidate[];

    if (useAI) {
      updateJob(jobId, { stage: "AIが各候補の内容を判定中...", progress: 65 });
      scored = await mapWithConcurrency(candidates, 2, async (c) => {
        const segAudioPath = path.join(workDir, `seg-${Math.round(c.startSec)}-${uuidv4().slice(0, 8)}.m4a`);
        try {
          await extractAudioSegment(videoPath, segAudioPath, c.startSec, c.endSec - c.startSec);
          const transcript = await transcribeSegment(segAudioPath);
          const judged = await judgeHighlight({
            transcript,
            startSec: c.startSec,
            endSec: c.endSec,
            featureScore: c.featureScore,
          });
          const finalScore = Math.round(0.4 * c.featureScore + 0.6 * judged.score);
          return {
            candidate: c,
            finalScore,
            title: judged.title,
            reason: judged.reason,
            transcript,
            aiScore: judged.score,
          };
        } catch {
          return {
            candidate: c,
            finalScore: c.featureScore,
            title: `ハイライト (${formatTime(c.startSec)})`,
          };
        } finally {
          fs.promises.unlink(segAudioPath).catch(() => {});
        }
      });
    } else {
      scored = candidates.map((c) => ({
        candidate: c,
        finalScore: c.featureScore,
        title: `ハイライト (${formatTime(c.startSec)})`,
      }));
    }

    scored.sort((a, b) => b.finalScore - a.finalScore);
    const top = scored
      .slice(0, job.options.numClips)
      .sort((a, b) => a.candidate.startSec - b.candidate.startSec);

    updateJob(jobId, { stage: "クリップを書き出し中...", progress: 80 });
    const outDir = clipsDir(jobId);
    ensureDir(outDir);

    const clips: HighlightClip[] = [];
    for (let i = 0; i < top.length; i++) {
      const item = top[i];
      const fileName = `clip-${String(i + 1).padStart(2, "0")}.mp4`;
      const outPath = path.join(outDir, fileName);
      await cutClip(videoPath, outPath, item.candidate.startSec, item.candidate.endSec - item.candidate.startSec);

      clips.push({
        id: uuidv4(),
        index: i + 1,
        startSec: item.candidate.startSec,
        endSec: item.candidate.endSec,
        durationSec: item.candidate.endSec - item.candidate.startSec,
        score: item.finalScore,
        featureScore: item.candidate.featureScore,
        aiScore: item.aiScore,
        title: item.title,
        reason: item.reason,
        transcript: item.transcript,
        fileName,
      });

      updateJob(jobId, { progress: 80 + Math.round((15 * (i + 1)) / top.length) });
    }

    updateJob(jobId, {
      status: "completed",
      stage: "完了しました",
      progress: 100,
      clips,
      warning,
    });
  } catch (err) {
    updateJob(jobId, {
      status: "failed",
      stage: "エラーが発生しました",
      error: err instanceof Error ? err.message : String(err),
    });
  } finally {
    // 元動画・抽出音声は切り抜き完了後は不要なので削除してディスクを節約する
    fs.promises.rm(workDir, { recursive: true, force: true }).catch(() => {});
  }
}
