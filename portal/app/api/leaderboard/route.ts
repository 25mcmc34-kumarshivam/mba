import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { PEOPLE, todayKey } from "@/lib/social";
import { loadStats, shiftKey, emptyDay } from "@/lib/stats";

// Leaderboard for one day, plus the last 7 days for the competition totals.
export async function GET(req: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const param = new URL(req.url).searchParams.get("date");
  const date = param && /^\d{4}-\d{2}-\d{2}$/.test(param) ? param : todayKey();
  const db = await getDb();
  const week = await loadStats(db, shiftKey(date, -6), date);
  const people = Object.fromEntries(
    PEOPLE.map((p) => {
      const days = Object.entries(week[p]);
      const weekTotals = days.reduce(
        (acc, [, d]) => ({
          studySec: acc.studySec + d.studySec,
          tests: acc.tests + d.tests.length,
          scoreSum: acc.scoreSum + d.tests.reduce((s, t) => s + t.pct, 0),
        }),
        { studySec: 0, tests: 0, scoreSum: 0 },
      );
      return [p, {
        day: week[p][date] ?? emptyDay(),
        week: { studySec: weekTotals.studySec, tests: weekTotals.tests, avgPct: weekTotals.tests ? Math.round(weekTotals.scoreSum / weekTotals.tests) : 0 },
      }];
    }),
  );
  return NextResponse.json({ date, people });
}
