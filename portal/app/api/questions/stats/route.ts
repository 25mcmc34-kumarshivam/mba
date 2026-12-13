import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { getDb } from "@/lib/db";

// Question bank totals: per topic and per difficulty.
export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const db = await getDb();
  const rows = await db
    .collection("questions")
    .aggregate<{ _id: { topic: string; difficulty: string }; count: number }>([
      { $group: { _id: { topic: "$topic", difficulty: "$difficulty" }, count: { $sum: 1 } } },
    ])
    .toArray();

  const byTopic: Record<string, { easy: number; moderate: number; difficult: number; total: number }> = {};
  for (const row of rows) {
    const t = (byTopic[row._id.topic] ??= { easy: 0, moderate: 0, difficult: 0, total: 0 });
    const d = row._id.difficulty as "easy" | "moderate" | "difficult";
    if (d in t) t[d] += row.count;
    t.total += row.count;
  }
  const total = Object.values(byTopic).reduce((sum, t) => sum + t.total, 0);
  return NextResponse.json({ total, byTopic });
}
