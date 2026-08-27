import { NextRequest, NextResponse } from "next/server";
import { getDb, type ReplyHistoryRow } from "@/lib/db";

export async function GET(req: NextRequest) {
  const db = getDb();
  const limitParam = req.nextUrl.searchParams.get("limit");
  const limit = Math.min(Math.max(Number(limitParam) || 50, 1), 200);

  const rows = db
    .prepare(
      "SELECT * FROM reply_history ORDER BY created_at DESC, id DESC LIMIT ?"
    )
    .all(limit) as ReplyHistoryRow[];

  return NextResponse.json({
    items: rows.map((row) => ({
      id: row.id,
      inquiryText: row.inquiry_text,
      tone: row.tone,
      generatedReply: row.generated_reply,
      usedFaqIds: JSON.parse(row.used_faq_ids || "[]"),
      createdAt: row.created_at,
    })),
  });
}
