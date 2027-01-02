import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { closeStaleSessions, dateKeyOf, personOf } from "@/lib/social";

const CATEGORIES = ["Self-study", "Lecture", "Doubt solving"] as const;

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const category = CATEGORIES.includes(body?.category) ? body.category : "Self-study";
  const db = await getDb();
  await closeStaleSessions(db, session.userId);
  const existing = await db.collection("study_sessions").findOne({ userId: session.userId, endedAt: null });
  if (existing) return NextResponse.json({ id: existing._id.toString(), startedAt: existing.startedAt, category: existing.category });
  const now = new Date();
  const r = await db.collection("study_sessions").insertOne({
    userId: session.userId,
    person: personOf(session.name),
    category,
    startedAt: now,
    lastBeat: now,
    endedAt: null,
    durationSec: 0,
    dateKey: dateKeyOf(now),
  });
  return NextResponse.json({ id: r.insertedId.toString(), startedAt: now, category });
}
