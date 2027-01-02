import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { dateKeyOf } from "@/lib/social";

export async function POST() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const db = await getDb();
  const sessions = db.collection("study_sessions");
  const open = await sessions.findOne({ userId: session.userId, endedAt: null });
  if (!open) return NextResponse.json({ stopped: false });
  const endedAt = new Date();
  const durationSec = Math.max(0, Math.round((endedAt.getTime() - new Date(open.startedAt).getTime()) / 1000));
  await sessions.updateOne({ _id: open._id }, { $set: { endedAt, lastBeat: endedAt, durationSec, dateKey: dateKeyOf(new Date(open.startedAt)) } });
  return NextResponse.json({ stopped: true, durationSec });
}
