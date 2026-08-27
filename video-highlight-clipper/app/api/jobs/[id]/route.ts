import { NextRequest, NextResponse } from "next/server";
import { getJob } from "@/lib/jobStore";
import { isSafeId } from "@/lib/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const { id } = params;
  if (!isSafeId(id)) {
    return NextResponse.json({ error: "invalid id" }, { status: 400 });
  }

  const job = getJob(id);
  if (!job) {
    return NextResponse.json({ error: "ジョブが見つかりません" }, { status: 404 });
  }

  return NextResponse.json({ job });
}
