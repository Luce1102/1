"use client";

import { useState } from "react";

type Tone = "polite" | "formal" | "friendly" | "concise";

const TONE_OPTIONS: { value: Tone; label: string }[] = [
  { value: "polite", label: "丁寧・標準的な敬語" },
  { value: "formal", label: "フォーマル・かしこまった文体" },
  { value: "friendly", label: "親しみやすい・カジュアル" },
  { value: "concise", label: "簡潔・要点のみ" },
];

interface UsedFaq {
  id: number;
  question: string;
  score: number;
}

export default function HomePage() {
  const [inquiryText, setInquiryText] = useState("");
  const [tone, setTone] = useState<Tone>("polite");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reply, setReply] = useState<string | null>(null);
  const [usedFaqs, setUsedFaqs] = useState<UsedFaq[]>([]);
  const [copied, setCopied] = useState(false);

  async function handleGenerate() {
    if (!inquiryText.trim()) {
      setError("問い合わせ内容を入力してください。");
      return;
    }
    setLoading(true);
    setError(null);
    setReply(null);
    setCopied(false);
    try {
      const res = await fetch("/api/generate-reply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ inquiryText, tone }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "生成に失敗しました。");
      }
      setReply(data.reply);
      setUsedFaqs(data.usedFaqs || []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "不明なエラーが発生しました。");
    } finally {
      setLoading(false);
    }
  }

  async function handleCopy() {
    if (!reply) return;
    await navigator.clipboard.writeText(reply);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold">返信文案を作成</h1>
        <p className="mt-1 text-sm text-gray-500">
          お客様からの問い合わせ内容を貼り付けると、AIが返信メールの文案を作成します。
        </p>
      </div>

      <div className="rounded-lg border bg-white p-6 shadow-sm">
        <label className="block text-sm font-medium text-gray-700">
          問い合わせ内容
        </label>
        <textarea
          className="mt-2 w-full rounded-md border border-gray-300 p-3 text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
          rows={8}
          placeholder="例: 先日注文した商品がまだ届いていません。注文番号は12345です。"
          value={inquiryText}
          onChange={(e) => setInquiryText(e.target.value)}
        />

        <div className="mt-4">
          <label className="block text-sm font-medium text-gray-700">
            返信のトーン
          </label>
          <select
            className="mt-2 w-full max-w-xs rounded-md border border-gray-300 p-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
            value={tone}
            onChange={(e) => setTone(e.target.value as Tone)}
          >
            {TONE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <button
          onClick={handleGenerate}
          disabled={loading}
          className="mt-5 rounded-md bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? "生成中..." : "返信文案を生成"}
        </button>

        {error && (
          <p className="mt-3 text-sm text-red-600" role="alert">
            {error}
          </p>
        )}
      </div>

      {reply && (
        <div className="rounded-lg border bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">生成された返信文案</h2>
            <button
              onClick={handleCopy}
              className="rounded-md border border-gray-300 px-3 py-1.5 text-xs font-medium text-gray-600 hover:bg-gray-50"
            >
              {copied ? "コピーしました" : "コピー"}
            </button>
          </div>
          <pre className="mt-3 whitespace-pre-wrap rounded-md bg-gray-50 p-4 text-sm leading-relaxed">
            {reply}
          </pre>

          {usedFaqs.length > 0 && (
            <div className="mt-4 border-t pt-4">
              <p className="text-xs font-medium text-gray-500">
                参照したFAQ
              </p>
              <ul className="mt-2 space-y-1">
                {usedFaqs.map((f) => (
                  <li key={f.id} className="text-xs text-gray-600">
                    ・{f.question}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
