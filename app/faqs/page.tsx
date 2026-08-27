"use client";

import { useEffect, useState } from "react";

interface Faq {
  id: number;
  question: string;
  answer: string;
  tags: string;
  created_at: string;
}

export default function FaqsPage() {
  const [items, setItems] = useState<Faq[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [tags, setTags] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const res = await fetch("/api/faqs");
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

  async function handleAdd() {
    if (!question.trim() || !answer.trim()) {
      setError("質問と回答は必須です。");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/faqs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question, answer, tags }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "追加に失敗しました。");
      setItems((prev) => [data.item, ...prev]);
      setQuestion("");
      setAnswer("");
      setTags("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "不明なエラーが発生しました。");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(id: number) {
    if (!confirm("このFAQを削除しますか?")) return;
    await fetch(`/api/faqs/${id}`, { method: "DELETE" });
    setItems((prev) => prev.filter((item) => item.id !== id));
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold">FAQ管理</h1>
        <p className="mt-1 text-sm text-gray-500">
          登録したFAQは返信文案の生成時に自動で参照されます。
        </p>
      </div>

      <div className="rounded-lg border bg-white p-6 shadow-sm">
        <h2 className="text-sm font-semibold text-gray-700">新しいFAQを追加</h2>
        <div className="mt-3 space-y-3">
          <input
            className="w-full rounded-md border border-gray-300 p-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
            placeholder="質問 (例: 返品したい)"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
          />
          <textarea
            className="w-full rounded-md border border-gray-300 p-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
            placeholder="回答"
            rows={4}
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
          />
          <input
            className="w-full rounded-md border border-gray-300 p-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
            placeholder="タグ (カンマ区切り、任意)"
            value={tags}
            onChange={(e) => setTags(e.target.value)}
          />
          <button
            onClick={handleAdd}
            disabled={submitting}
            className="rounded-md bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting ? "追加中..." : "追加"}
          </button>
        </div>
        {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
      </div>

      {loading && <p className="text-sm text-gray-500">読み込み中...</p>}

      <ul className="space-y-3">
        {items.map((faq) => (
          <li key={faq.id} className="rounded-lg border bg-white p-4 shadow-sm">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-gray-800">
                  Q. {faq.question}
                </p>
                <p className="mt-1 whitespace-pre-wrap text-sm text-gray-600">
                  A. {faq.answer}
                </p>
                {faq.tags && (
                  <p className="mt-2 text-xs text-gray-400">タグ: {faq.tags}</p>
                )}
              </div>
              <button
                onClick={() => handleDelete(faq.id)}
                className="shrink-0 text-xs text-red-500 hover:underline"
              >
                削除
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
