"use client";

import { useEffect, useState } from "react";

interface HistoryItem {
  id: number;
  inquiryText: string;
  tone: string;
  generatedReply: string;
  usedFaqIds: number[];
  createdAt: string;
}

const TONE_LABELS: Record<string, string> = {
  polite: "丁寧",
  formal: "フォーマル",
  friendly: "カジュアル",
  concise: "簡潔",
};

export default function HistoryPage() {
  const [items, setItems] = useState<HistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<number | null>(null);

  async function load() {
    setLoading(true);
    try {
      const res = await fetch("/api/history");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "取得に失敗しました。");
      setItems(data.items);
    } catch (e) {
      setError(e instanceof Error ? e.message : "不明なエラーが発生しました。");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function handleDelete(id: number) {
    if (!confirm("この履歴を削除しますか?")) return;
    await fetch(`/api/history/${id}`, { method: "DELETE" });
    setItems((prev) => prev.filter((item) => item.id !== id));
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">返信履歴</h1>
        <p className="mt-1 text-sm text-gray-500">
          これまでに生成した問い合わせと返信文案の一覧です。
        </p>
      </div>

      {loading && <p className="text-sm text-gray-500">読み込み中...</p>}
      {error && <p className="text-sm text-red-600">{error}</p>}
      {!loading && items.length === 0 && (
        <p className="text-sm text-gray-500">まだ履歴がありません。</p>
      )}

      <ul className="space-y-3">
        {items.map((item) => {
          const isExpanded = expandedId === item.id;
          return (
            <li
              key={item.id}
              className="rounded-lg border bg-white p-4 shadow-sm"
            >
              <div className="flex items-start justify-between gap-4">
                <button
                  className="flex-1 text-left"
                  onClick={() =>
                    setExpandedId(isExpanded ? null : item.id)
                  }
                >
                  <p className="line-clamp-2 text-sm font-medium text-gray-800">
                    {item.inquiryText}
                  </p>
                  <div className="mt-1 flex items-center gap-2 text-xs text-gray-400">
                    <span>{new Date(item.createdAt).toLocaleString("ja-JP")}</span>
                    <span className="rounded bg-gray-100 px-2 py-0.5">
                      {TONE_LABELS[item.tone] || item.tone}
                    </span>
                  </div>
                </button>
                <button
                  onClick={() => handleDelete(item.id)}
                  className="shrink-0 text-xs text-red-500 hover:underline"
                >
                  削除
                </button>
              </div>

              {isExpanded && (
                <div className="mt-3 border-t pt-3">
                  <p className="text-xs font-medium text-gray-500">問い合わせ内容</p>
                  <p className="mt-1 whitespace-pre-wrap text-sm text-gray-700">
                    {item.inquiryText}
                  </p>
                  <p className="mt-3 text-xs font-medium text-gray-500">
                    生成された返信
                  </p>
                  <pre className="mt-1 whitespace-pre-wrap rounded-md bg-gray-50 p-3 text-sm leading-relaxed">
                    {item.generatedReply}
                  </pre>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
