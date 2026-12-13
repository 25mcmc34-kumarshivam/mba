import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { currentExam } from "@/lib/exam";
import { buildQuestionFilter } from "@/lib/questions";

// Question bank counts. rows = one entry per (subject, source, year, slot, set, topic, level) with its count.
// Missing year or slot comes back as "" so the screens can filter on every level.
export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const db = await getDb();
  const exam = await currentExam();
  type Key = { subject: string; origin: string; year: number | null; slot: number | null; set: string; topic: string; difficulty: string };
  const groups = await db
    .collection("questions")
    .aggregate<{ _id: Key; count: number }>([
      { $match: buildQuestionFilter({ exam }) },
      {
        $group: {
          _id: {
            subject: { $ifNull: ["$subject", "Unlabelled"] },
            origin: { $ifNull: ["$origin", "Unlabelled"] },
            year: { $ifNull: ["$year", null] },
            slot: { $ifNull: ["$slot", null] },
            set: { $ifNull: ["$set", "Unlabelled"] },
            topic: "$topic",
            difficulty: "$difficulty",
          },
          count: { $sum: 1 },
        },
      },
    ])
    .toArray();

  const rows = groups.map((g) => ({
    subject: g._id.subject,
    origin: g._id.origin,
    year: g._id.year ? String(g._id.year) : "",
    slot: g._id.slot ? String(g._id.slot) : "",
    set: g._id.set,
    topic: g._id.topic,
    difficulty: g._id.difficulty,
    count: g.count,
  }));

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
