import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export async function DELETE(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const id = Number(params.id);
  if (!Number.isInteger(id)) {
    return NextResponse.json({ error: "不正なIDです。" }, { status: 400 });
  }
  const db = getDb();
  db.prepare("DELETE FROM reply_history WHERE id = ?").run(id);
  return NextResponse.json({ ok: true });
}
