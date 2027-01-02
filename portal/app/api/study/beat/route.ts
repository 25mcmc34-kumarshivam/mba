import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { getDb } from "@/lib/db";

// Called every 30 seconds while the timer runs, so a closed browser loses at most 30 seconds.
export async function POST() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const db = await getDb();
  const r = await db.collection("study_sessions").updateOne({ userId: session.userId, endedAt: null }, { $set: { lastBeat: new Date() } });
  return NextResponse.json({ running: r.matchedCount > 0 });
}
