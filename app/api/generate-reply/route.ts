import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { findRelevantFaqs } from "@/lib/faq";
import { generateReply, type Tone } from "@/lib/openai";

const VALID_TONES: Tone[] = ["polite", "formal", "friendly", "concise"];

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const inquiryText: string = (body.inquiryText || "").trim();
    const tone: Tone = VALID_TONES.includes(body.tone) ? body.tone : "polite";

    if (!inquiryText) {
      return NextResponse.json(
        { error: "問い合わせ内容を入力してください。" },
        { status: 400 }
      );
    }

    const relevantFaqs = findRelevantFaqs(inquiryText);
    const reply = await generateReply(inquiryText, tone, relevantFaqs);

    const db = getDb();
    const usedFaqIds = relevantFaqs.map((f) => f.id);
    const insert = db.prepare(
      `INSERT INTO reply_history (inquiry_text, tone, generated_reply, used_faq_ids)
       VALUES (?, ?, ?, ?)`
    );
    const result = insert.run(
      inquiryText,
      tone,
      reply,
      JSON.stringify(usedFaqIds)
    );

    return NextResponse.json({
      id: result.lastInsertRowid,
      reply,
      usedFaqs: relevantFaqs.map((f) => ({
        id: f.id,
        question: f.question,
        score: Math.round(f.score * 100) / 100,
      })),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "不明なエラーが発生しました。";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
