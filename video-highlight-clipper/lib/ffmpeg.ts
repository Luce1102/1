import { spawn } from "node:child_process";
import ffmpegPath from "ffmpeg-static";
import { path as ffprobePath } from "@ffprobe-installer/ffprobe";

const FFMPEG_BIN = (ffmpegPath as unknown as string) || "ffmpeg";
const FFPROBE_BIN = ffprobePath || "ffprobe";

function run(
  bin: string,
  args: string[],
  timeoutMs = 10 * 60 * 1000
): Promise<{ stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn(bin, args);
    let stdout = "";
    let stderr = "";
    const timer = setTimeout(() => {
      child.kill("SIGKILL");
      reject(new Error(`${bin} timed out after ${timeoutMs}ms`));
    }, timeoutMs);

    child.stdout.on("data", (d) => {
      stdout += d.toString();
    });
    child.stderr.on("data", (d) => {
      stderr += d.toString();
      // keep stderr bounded in memory for very long ffmpeg logs
      if (stderr.length > 2_000_000) {
        stderr = stderr.slice(-1_000_000);
      }
    });
    child.on("error", (err) => {
      clearTimeout(timer);
      reject(err);
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      if (code === 0) {
        resolve({ stdout, stderr });
      } else {
        reject(new Error(`${bin} exited with code ${code}: ${stderr.slice(-4000)}`));
      }
    });
  });
}

export async function getVideoDurationSec(inputPath: string): Promise<number> {
  const { stdout } = await run(FFPROBE_BIN, [
    "-v",
    "error",
    "-show_entries",
    "format=duration",
    "-of",
    "json",
    inputPath,
  ]);
  const parsed = JSON.parse(stdout);
  const duration = parseFloat(parsed?.format?.duration);
  if (!Number.isFinite(duration)) {
    throw new Error("動画の長さを取得できませんでした");
  }
  return duration;
}

/** 音声を解析用に mono 16kHz PCM WAV として書き出す */
export async function extractAudioWav(inputPath: string, outputWavPath: string): Promise<void> {
  await run(FFMPEG_BIN, [
    "-y",
    "-i",
    inputPath,
    "-vn",
    "-ac",
    "1",
    "-ar",
    "16000",
    "-f",
    "wav",
    outputWavPath,
  ]);
}

export interface SceneChange {
  time: number;
}

/**
 * ffmpeg の scene 検出フィルタを使って、映像の切り替わり（カット割り・動きの激しい変化）の
 * タイムスタンプ一覧を取得する。閾値を超えたフレームだけが showinfo に出力される。
 */
export async function detectSceneChanges(
  inputPath: string,
  threshold = 0.35
): Promise<SceneChange[]> {
  const { stderr } = await run(
    FFMPEG_BIN,
    [
      "-i",
      inputPath,
      "-filter:v",
      `select='gt(scene,${threshold})',showinfo`,
      "-f",
      "null",
      "-",
    ],
    15 * 60 * 1000
  );

  const changes: SceneChange[] = [];
  const regex = /pts_time:([0-9.]+)/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(stderr)) !== null) {
    const time = parseFloat(match[1]);
    if (Number.isFinite(time)) {
      changes.push({ time });
    }
  }
  return changes;
}

/** 動画から指定区間を切り出して mp4 として保存する */
export async function cutClip(
  inputPath: string,
  outputPath: string,
  startSec: number,
  durationSec: number
): Promise<void> {
  await run(FFMPEG_BIN, [
    "-y",
    "-ss",
    Math.max(0, startSec).toFixed(2),
    "-i",
    inputPath,
    "-t",
    durationSec.toFixed(2),
    "-c:v",
    "libx264",
    "-preset",
    "veryfast",
    "-crf",
    "20",
    "-c:a",
    "aac",
    "-b:a",
    "128k",
    "-movflags",
    "+faststart",
    outputPath,
  ]);
}

/** 音声区間を Whisper 送信用に軽量な m4a として切り出す */
export async function extractAudioSegment(
  inputPath: string,
  outputPath: string,
  startSec: number,
  durationSec: number
): Promise<void> {
  await run(FFMPEG_BIN, [
    "-y",
    "-ss",
    Math.max(0, startSec).toFixed(2),
    "-i",
    inputPath,
    "-t",
    durationSec.toFixed(2),
    "-vn",
    "-ac",
    "1",
    "-ar",
    "16000",
    "-c:a",
    "aac",
    "-b:a",
    "64k",
    outputPath,
  ]);
}
