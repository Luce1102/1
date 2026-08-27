import OpenAI from "openai";
import type { ScoredFaq } from "./faq";

export type Tone = "polite" | "formal" | "friendly" | "concise";

export const TONE_LABELS: Record<Tone, string> = {
  polite: "丁寧・標準的な敬語",
  formal: "フォーマル・かしこまった文体",
  friendly: "親しみやすい・カジュアルな文体",
  concise: "簡潔・要点のみ",
};

let client: OpenAI | null = null;

function getClient(): OpenAI {
  if (!process.env.OPENAI_API_KEY) {
    throw new Error(
      "OPENAI_API_KEY が設定されていません。.env.local に設定してください。"
    );
  }
  if (!client) {
    client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  }
  return client;
}

function buildPrompt(
  inquiryText: string,
  tone: Tone,
  faqs: ScoredFaq[]
): { system: string; user: string } {
  const faqContext =
    faqs.length > 0
      ? faqs
          .map(
            (f, i) =>
              `[参考FAQ${i + 1}] Q: ${f.question}\nA: ${f.answer}`
          )
          .join("\n\n")
      : "(関連するFAQは見つかりませんでした。一般的な顧客対応の知識で回答してください。)";

  const system = `あなたはカスタマーサポート担当者の返信文案作成を支援するアシスタントです。
以下の方針を厳守してください。
- 与えられた「お客様からの問い合わせ」に対する返信メールの本文のみを日本語で作成する。
- 文体は「${TONE_LABELS[tone]}」にする。
- 参考FAQに関連情報があれば積極的に活用し、正確な情報のみを伝える。FAQにない事実を断定的に書かない。
- 挨拶文、本題への回答、結びの一文を含める。件名は不要。
- 不明な点や個別確認が必要な事項は、その旨を丁寧に伝える。`;

  const user = `# お客様からの問い合わせ
${inquiryText}

# 参考情報
${faqContext}

上記を踏まえて、返信メールの本文を作成してください。`;

  return { system, user };
}

export async function generateReply(
  inquiryText: string,
  tone: Tone,
  faqs: ScoredFaq[]
): Promise<string> {
  const { system, user } = buildPrompt(inquiryText, tone, faqs);
  const openai = getClient();

  const completion = await openai.chat.completions.create({
    model: process.env.OPENAI_MODEL || "gpt-4o-mini",
    temperature: 0.4,
    messages: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
  });

  const reply = completion.choices[0]?.message?.content?.trim();
  if (!reply) {
    throw new Error("AIからの返信生成に失敗しました。");
  }
  return reply;
}
