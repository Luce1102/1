import fs from "node:fs";
import OpenAI from "openai";

let client: OpenAI | null = null;

function getClient(): OpenAI | null {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return null;
  if (!client) client = new OpenAI({ apiKey });
  return client;
}

export function isAIAvailable(): boolean {
  return !!process.env.OPENAI_API_KEY;
}

export interface AIJudgeResult {
  score: number;
  title: string;
  reason: string;
}

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

/** 音声区間を Whisper で文字起こしする */
export async function transcribeSegment(audioFilePath: string): Promise<string> {
  const openai = getClient();
  if (!openai) throw new Error("OPENAI_API_KEY is not set");
  const model = process.env.OPENAI_TRANSCRIBE_MODEL || "whisper-1";
  const resp = await openai.audio.transcriptions.create({
    file: fs.createReadStream(audioFilePath),
    model,
  });
  return (resp.text || "").trim();
}

/** 文字起こしと特徴量スコアをもとに、ハイライトとしての魅力度をAIに判定させる */
export async function judgeHighlight(params: {
  transcript: string;
  startSec: number;
  endSec: number;
  featureScore: number;
}): Promise<AIJudgeResult> {
  const openai = getClient();
  if (!openai) throw new Error("OPENAI_API_KEY is not set");
  const model = process.env.OPENAI_MODEL || "gpt-4o-mini";

  const system = `あなたは動画編集者のアシスタントです。渡された動画の一部区間の文字起こしと、
音声の盛り上がり具合(0-100、大きいほど音量変化が激しい)を参考に、
その区間が「切り抜き動画のハイライト」としてどれくらい魅力的かを判定してください。
盛り上がり・驚き・笑い・感情の高まり・重要な発言・面白い展開などを高く評価してください。
必ず次のJSON形式のみで出力してください(説明文やコードブロックは不要です):
{"score": 0から100の整数, "title": "15文字程度の日本語の短いタイトル", "reason": "30文字程度の判定理由"}`;

  const user = `区間: ${formatTime(params.startSec)} 〜 ${formatTime(params.endSec)}
音声特徴量スコア: ${params.featureScore}
文字起こし: ${params.transcript || "(発話なし、または聞き取れませんでした)"}`;

  const completion = await openai.chat.completions.create({
    model,
    messages: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
    response_format: { type: "json_object" },
    temperature: 0.4,
  });

  const raw = completion.choices[0]?.message?.content || "{}";
  let parsed: Record<string, unknown> = {};
  try {
    parsed = JSON.parse(raw);
  } catch {
    parsed = {};
  }

  const score = clamp(Math.round(Number(parsed.score) || params.featureScore), 0, 100);
  const title =
    typeof parsed.title === "string" && parsed.title.trim()
      ? parsed.title.trim()
      : `ハイライト (${formatTime(params.startSec)})`;
  const reason = typeof parsed.reason === "string" ? parsed.reason.trim() : "";

  return { score, title, reason };
}
