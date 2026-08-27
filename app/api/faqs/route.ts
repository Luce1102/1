import { NextRequest, NextResponse } from "next/server";
import { getDb, type Faq } from "@/lib/db";

export async function GET() {
  const db = getDb();
  const rows = db.prepare("SELECT * FROM faqs ORDER BY id DESC").all() as Faq[];
  return NextResponse.json({ items: rows });
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const question: string = (body.question || "").trim();
  const answer: string = (body.answer || "").trim();
  const tags: string = (body.tags || "").trim();

  if (!question || !answer) {
    return NextResponse.json(
      { error: "質問と回答は必須です。" },
      { status: 400 }
    );
  }

  const db = getDb();
  const result = db
    .prepare("INSERT INTO faqs (question, answer, tags) VALUES (?, ?, ?)")
    .run(question, answer, tags);

  const created = db
    .prepare("SELECT * FROM faqs WHERE id = ?")
    .get(result.lastInsertRowid) as Faq;

  return NextResponse.json({ item: created }, { status: 201 });
}
