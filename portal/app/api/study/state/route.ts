import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { closeStaleSessions } from "@/lib/social";

// The open timer (if any) and today's study total for the signed-in user.
export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const db = await getDb();
  await closeStaleSessions(db, session.userId);
  const open = await db.collection("study_sessions").findOne({ userId: session.userId, endedAt: null });
  return NextResponse.json({
    open: open ? { id: open._id.toString(), startedAt: open.startedAt, category: open.category } : null,
  });
}
