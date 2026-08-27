import { NextRequest, NextResponse } from "next/server";
import fs from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline as streamPipeline } from "node:stream/promises";
import { v4 as uuidv4 } from "uuid";
import { createJob } from "@/lib/jobStore";
import { uploadDir, ensureDir } from "@/lib/storage";
import { runPipeline } from "@/lib/pipeline";
import type { Job } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED_EXTENSIONS = [".mp4", ".mov", ".webm", ".mkv", ".m4v"];
const MAX_SIZE_BYTES = 500 * 1024 * 1024; // 500MB (ローカル/セルフホスト利用を想定した上限)

function clampInt(value: FormDataEntryValue | null, def: number, lo: number, hi: number): number {
  const n = typeof value === "string" ? parseInt(value, 10) : NaN;
  const v = Number.isFinite(n) ? n : def;
  return Math.max(lo, Math.min(hi, v));
}

export async function POST(req: NextRequest) {
  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return NextResponse.json({ error: "リクエストの解析に失敗しました" }, { status: 400 });
  }

  const file = formData.get("video");
  if (!(file instanceof File) || file.size === 0) {
    return NextResponse.json({ error: "動画ファイルが指定されていません" }, { status: 400 });
  }

  const ext = path.extname(file.name || "").toLowerCase() || ".mp4";
  if (!ALLOWED_EXTENSIONS.includes(ext)) {
    return NextResponse.json(
      { error: `対応していないファイル形式です (${ext})。対応形式: ${ALLOWED_EXTENSIONS.join(", ")}` },
      { status: 400 }
    );
  }
  if (file.size > MAX_SIZE_BYTES) {
    return NextResponse.json(
      { error: `ファイルサイズが大きすぎます（上限${Math.round(MAX_SIZE_BYTES / 1024 / 1024)}MB）` },
      { status: 400 }
    );
  }

  const numClips = clampInt(formData.get("numClips"), 3, 1, 12);
  const minClipSec = clampInt(formData.get("minClipSec"), 8, 3, 120);
  const maxClipSec = Math.max(minClipSec, clampInt(formData.get("maxClipSec"), 25, minClipSec, 180));
  const useAI = formData.get("useAI") === "true";

  const jobId = uuidv4();
  const dir = uploadDir(jobId);
  ensureDir(dir);
  const videoPath = path.join(dir, `original${ext}`);

  try {
    await streamPipeline(
      Readable.fromWeb(file.stream() as unknown as import("node:stream/web").ReadableStream),
      fs.createWriteStream(videoPath)
    );
  } catch {
    await fs.promises.rm(dir, { recursive: true, force: true }).catch(() => {});
    return NextResponse.json({ error: "ファイルの保存に失敗しました" }, { status: 500 });
  }

  const now = Date.now();
  const job: Job = {
    id: jobId,
    createdAt: now,
    updatedAt: now,
    status: "queued",
    progress: 0,
    stage: "キューに追加しました",
    originalFileName: file.name || "video",
    options: { numClips, minClipSec, maxClipSec, useAI },
    clips: [],
  };
  createJob(job);

  // バックグラウンドで処理を開始し、レスポンスは待たずに返す
  runPipeline(jobId, videoPath).catch(() => {
    /* runPipeline はエラーをジョブ状態に記録するのでここでは無視してよい */
  });

  return NextResponse.json({ jobId });
}
