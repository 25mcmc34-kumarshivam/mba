import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { getDb } from "@/lib/db";

// Question bank totals. rows = every (set, topic, difficulty) count, so the screens can filter by set.
// byTopic = totals per topic across all sets. sets = the set names that exist.
export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const db = await getDb();
  const groups = await db
    .collection("questions")
    .aggregate<{ _id: { set: string; topic: string; difficulty: string }; count: number }>([
      {
        $group: {
          _id: { set: { $ifNull: ["$set", "Unlabelled"] }, topic: "$topic", difficulty: "$difficulty" },
          count: { $sum: 1 },
        },
      },
    ])
    .toArray();

  const rows = groups.map((g) => ({ set: g._id.set, topic: g._id.topic, difficulty: g._id.difficulty, count: g.count }));

  const byTopic: Record<string, { easy: number; moderate: number; difficult: number; total: number }> = {};
  for (const row of rows) {
    const t = (byTopic[row.topic] ??= { easy: 0, moderate: 0, difficult: 0, total: 0 });
    const d = row.difficulty as "easy" | "moderate" | "difficult";
    if (d in t) t[d] += row.count;
    t.total += row.count;
  }
  const total = rows.reduce((sum, r) => sum + r.count, 0);
  const sets = [...new Set(rows.map((r) => r.set))].sort();
  return NextResponse.json({ total, byTopic, rows, sets });
}
