export type JobStatus = "queued" | "processing" | "completed" | "failed";

export interface HighlightClip {
  id: string;
  index: number;
  startSec: number;
  endSec: number;
  durationSec: number;
  /** 0-100の最終スコア（特徴量スコアとAIスコアを合成したもの） */
  score: number;
  /** 音声エネルギー・シーン変化など特徴量ベースのスコア（0-100） */
  featureScore: number;
  /** AIによる判定スコア（0-100）。AI未使用時はundefined */
  aiScore?: number;
  title: string;
  reason?: string;
  transcript?: string;
  fileName: string;
}

export interface JobOptions {
  numClips: number;
  minClipSec: number;
  maxClipSec: number;
  useAI: boolean;
}

export interface Job {
  id: string;
  createdAt: number;
  updatedAt: number;
  status: JobStatus;
  progress: number;
  stage: string;
  error?: string;
  warning?: string;
  originalFileName: string;
  videoDurationSec?: number;
  options: JobOptions;
  clips: HighlightClip[];
}
