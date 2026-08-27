import type { EnergyPoint } from "./audioAnalysis";
import type { SceneChange } from "./ffmpeg";

export interface Candidate {
  peakTime: number;
  startSec: number;
  endSec: number;
  /** 0-100: 音声エネルギー・シーン変化などの特徴量から算出したスコア */
  featureScore: number;
}

export interface DetectOptions {
  videoDurationSec: number;
  numClips: number;
  minClipSec: number;
  maxClipSec: number;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

/**
 * 音声エネルギー(RMS)とシーン変化の頻度を組み合わせて「盛り上がりスコア」の時系列を作り、
 * スコアの高い順に重複しない候補区間を選び出す。
 *
 * - 音量そのものだけでなく、直近の平均音量(ベースライン)からの「スパイク量」も加味することで、
 *   動画全体が静かな場合でも相対的な盛り上がりを検知できるようにする。
 * - シーン変化(カット割り・大きな動き)が近くに多いほどボーナスを加える。
 */
export function detectHighlightCandidates(
  energyPoints: EnergyPoint[],
  sceneChanges: SceneChange[],
  opts: DetectOptions
): Candidate[] {
  if (energyPoints.length === 0 || opts.videoDurationSec <= 0) return [];

  const windowSec =
    energyPoints.length > 1 ? energyPoints[1].t - energyPoints[0].t : 0.5;
  const baselineRadius = Math.max(1, Math.round(8 / windowSec));

  const baseline = energyPoints.map((_, i) => {
    const lo = Math.max(0, i - baselineRadius);
    const hi = Math.min(energyPoints.length - 1, i + baselineRadius);
    let sum = 0;
    for (let j = lo; j <= hi; j++) sum += energyPoints[j].rms;
    return sum / (hi - lo + 1);
  });

  const sceneTimes = sceneChanges.map((s) => s.time).sort((a, b) => a - b);
  function sceneBoost(t: number): number {
    const radius = 3;
    let lo = 0;
    let hi = sceneTimes.length;
    // binary search for lower bound of t - radius
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (sceneTimes[mid] < t - radius) lo = mid + 1;
      else hi = mid;
    }
    let count = 0;
    for (let i = lo; i < sceneTimes.length && sceneTimes[i] <= t + radius; i++) {
      count++;
    }
    return Math.min(1, count / 3);
  }

  const combined = energyPoints.map((p, i) => {
    const spike = Math.max(0, p.rms - baseline[i]);
    const score = 0.6 * p.rms + 0.25 * Math.min(1, spike * 3) + 0.15 * sceneBoost(p.t);
    return { t: p.t, score: Math.min(1, score) };
  });

  // 軽く平滑化してノイズによる誤検知を減らす
  const smoothed = combined.map((c, i) => {
    const lo = Math.max(0, i - 1);
    const hi = Math.min(combined.length - 1, i + 1);
    let sum = 0;
    for (let j = lo; j <= hi; j++) sum += combined[j].score;
    return { t: c.t, score: sum / (hi - lo + 1) };
  });

  const sortedByScore = [...smoothed].sort((a, b) => b.score - a.score);

  const clipLen = clamp((opts.minClipSec + opts.maxClipSec) / 2, opts.minClipSec, opts.maxClipSec);
  const minGap = clipLen * 0.6;
  const maxCandidates = Math.max(opts.numClips * 2, Math.min(opts.numClips + 4, 12));

  const candidates: Candidate[] = [];
  const chosenRanges: Array<[number, number]> = [];

  for (const point of sortedByScore) {
    if (candidates.length >= maxCandidates) break;
    if (point.score <= 0.05) break;

    const overlaps = chosenRanges.some(([s, e]) => point.t >= s - minGap && point.t <= e + minGap);
    if (overlaps) continue;

    let start = point.t - clipLen / 2;
    let end = point.t + clipLen / 2;
    if (start < 0) {
      end -= start;
      start = 0;
    }
    if (end > opts.videoDurationSec) {
      start -= end - opts.videoDurationSec;
      end = opts.videoDurationSec;
    }
    start = Math.max(0, start);
    end = Math.min(opts.videoDurationSec, end);

    if (end - start < Math.min(3, opts.minClipSec)) continue;

    chosenRanges.push([start, end]);
    candidates.push({
      peakTime: point.t,
      startSec: start,
      endSec: end,
      featureScore: Math.round(point.score * 100),
    });
  }

  candidates.sort((a, b) => a.startSec - b.startSec);
  return candidates;
}
