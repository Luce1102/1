"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Job } from "@/lib/types";

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export default function HomePage() {
  const [file, setFile] = useState<File | null>(null);
  const [numClips, setNumClips] = useState(3);
  const [minClipSec, setMinClipSec] = useState(8);
  const [maxClipSec, setMaxClipSec] = useState(25);
  const [useAI, setUseAI] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [job, setJob] = useState<Job | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopPolling = useCallback(() => {
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
  }, []);

  useEffect(() => stopPolling, [stopPolling]);

  const startPolling = useCallback(
    (jobId: string) => {
      stopPolling();
      pollRef.current = setInterval(async () => {
        try {
          const res = await fetch(`/api/jobs/${jobId}`, { cache: "no-store" });
          if (!res.ok) return;
          const data = await res.json();
          setJob(data.job as Job);
          if (data.job.status === "completed" || data.job.status === "failed") {
            stopPolling();
          }
        } catch {
          // ネットワーク瞬断は無視して次のポーリングで再試行
        }
      }, 2000);
    },
    [stopPolling]
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!file) {
      setUploadError("動画ファイルを選択してください");
      return;
    }
    if (minClipSec > maxClipSec) {
      setUploadError("クリップの最小長は最大長以下にしてください");
      return;
    }

    setUploadError(null);
    setSubmitting(true);
    setJob(null);

    try {
      const formData = new FormData();
      formData.append("video", file);
      formData.append("numClips", String(numClips));
      formData.append("minClipSec", String(minClipSec));
      formData.append("maxClipSec", String(maxClipSec));
      formData.append("useAI", useAI ? "true" : "false");

      const res = await fetch("/api/upload", { method: "POST", body: formData });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "アップロードに失敗しました");
      }
      setJob({
        id: data.jobId,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        status: "queued",
        progress: 0,
        stage: "キューに追加しました",
        originalFileName: file.name,
        options: { numClips, minClipSec, maxClipSec, useAI },
        clips: [],
      });
      startPolling(data.jobId);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "アップロードに失敗しました");
    } finally {
      setSubmitting(false);
    }
  }

  const isProcessing = job && (job.status === "queued" || job.status === "processing");

  return (
    <div className="space-y-8">
      <section>
        <p className="text-sm text-gray-600">
          動画をアップロードすると、音声の盛り上がり(音量の変化)やシーンの切り替わりを自動検出し、
          さらにAIで内容を判定して、盛り上がっている部分だけを短いクリップに切り抜きます。
        </p>
      </section>

      <form
        onSubmit={handleSubmit}
        className="space-y-5 rounded-lg border border-gray-200 bg-white p-6 shadow-sm"
      >
        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">動画ファイル</label>
          <input
            type="file"
            accept="video/mp4,video/quicktime,video/webm,video/x-matroska,.mp4,.mov,.webm,.mkv,.m4v"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className="block w-full text-sm text-gray-700 file:mr-4 file:rounded-md file:border-0 file:bg-brand-50 file:px-4 file:py-2 file:text-sm file:font-medium file:text-brand-700 hover:file:bg-brand-100"
          />
          {file && (
            <p className="mt-1 text-xs text-gray-500">
              {file.name} ({(file.size / 1024 / 1024).toFixed(1)}MB)
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">切り抜く数</label>
            <select
              value={numClips}
              onChange={(e) => setNumClips(Number(e.target.value))}
              className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
            >
              {[1, 2, 3, 4, 5, 6, 8, 10].map((n) => (
                <option key={n} value={n}>
                  {n}本
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">最短の長さ(秒)</label>
            <input
              type="number"
              min={3}
              max={120}
              value={minClipSec}
              onChange={(e) => setMinClipSec(Number(e.target.value))}
              className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">最長の長さ(秒)</label>
            <input
              type="number"
              min={3}
              max={180}
              value={maxClipSec}
              onChange={(e) => setMaxClipSec(Number(e.target.value))}
              className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <label className="flex items-center gap-2 text-sm text-gray-700">
          <input
            type="checkbox"
            checked={useAI}
            onChange={(e) => setUseAI(e.target.checked)}
            className="h-4 w-4 rounded border-gray-300"
          />
          AIで内容を判定してタイトルを付ける (サーバーに OPENAI_API_KEY が設定されている場合のみ)
        </label>

        {uploadError && (
          <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{uploadError}</p>
        )}

        <button
          type="submit"
          disabled={submitting || !!isProcessing}
          className="w-full rounded-md bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {submitting ? "アップロード中..." : "アップロードして解析開始"}
        </button>
      </form>

      {job && (
        <section className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm">
          <h2 className="mb-3 text-sm font-semibold text-gray-700">処理状況</h2>
          <p className="mb-2 text-sm text-gray-600">{job.originalFileName}</p>

          {isProcessing && (
            <div>
              <div className="mb-1 flex justify-between text-xs text-gray-500">
                <span>{job.stage}</span>
                <span>{job.progress}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-gray-200">
                <div
                  className="h-full bg-brand-600 transition-all duration-500"
                  style={{ width: `${job.progress}%` }}
                />
              </div>
            </div>
          )}

          {job.status === "failed" && (
            <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
              {job.error || "処理中にエラーが発生しました"}
            </p>
          )}

          {job.warning && (
            <p className="mt-3 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-800">
              {job.warning}
            </p>
          )}

          {job.status === "completed" && (
            <div className="mt-4 space-y-4">
              <p className="text-sm text-gray-600">
                {job.clips.length}件のハイライトを検出しました(動画全体: {formatTime(job.videoDurationSec || 0)})
              </p>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {job.clips.map((clip) => {
                  const src = `/api/clips/${job.id}/${clip.fileName}`;
                  return (
                    <div
                      key={clip.id}
                      className="overflow-hidden rounded-lg border border-gray-200 bg-gray-50"
                    >
                      <video controls preload="metadata" src={src} className="w-full bg-black" />
                      <div className="space-y-1 p-3">
                        <div className="flex items-center justify-between">
                          <h3 className="text-sm font-semibold text-gray-900">{clip.title}</h3>
                          <span className="rounded-full bg-brand-100 px-2 py-0.5 text-xs font-medium text-brand-700">
                            スコア {clip.score}
                          </span>
                        </div>
                        <p className="text-xs text-gray-500">
                          {formatTime(clip.startSec)} 〜 {formatTime(clip.endSec)}(
                          {Math.round(clip.durationSec)}秒)
                        </p>
                        {clip.reason && <p className="text-xs text-gray-600">{clip.reason}</p>}
                        <a
                          href={src}
                          download={`highlight-${clip.index}.mp4`}
                          className="mt-2 inline-block text-xs font-medium text-brand-600 hover:underline"
                        >
                          ダウンロード
                        </a>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
