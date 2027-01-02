import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { PEOPLE, todayKey } from "@/lib/social";
import { loadStats, shiftKey, emptyDay } from "@/lib/stats";

// Daily series for the charts: ?range=7 or ?range=30 (days ending today).
export async function GET(req: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const range = Number(new URL(req.url).searchParams.get("range")) === 30 ? 30 : 7;
  const end = todayKey();
  const start = shiftKey(end, -(range - 1));
  const db = await getDb();
  const stats = await loadStats(db, start, end);
  return NextResponse.json({ start, end, range, days: Array.from({ length: range }, (_, i) => shiftKey(start, i)), people: PEOPLE, stats, emptyDay: emptyDay() });
}
