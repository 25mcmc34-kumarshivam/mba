import { NextResponse } from "next/server";
import { unstable_cache } from "next/cache";
import { getSession } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { currentExam, type Exam } from "@/lib/exam";
import { buildQuestionFilter } from "@/lib/questions";

// Question bank counts. rows = one entry per (subject, source, year, slot, set, topic, level) with its count.
// Missing year or slot comes back as "" so the screens can filter on every level.
export async function GET(req: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const exam = await currentExam();
  const forTest = new URL(req.url).searchParams.get("scope") === "test";
  const groups = await cachedGroups(exam, forTest);
  const slotTypes = await cachedSlotTypes(exam);
  return buildStats(groups, slotTypes);
}

// Question counts change only on import, so cache the aggregation per exam for five minutes.
const cachedGroups = (exam: Exam | null, forTest: boolean) => unstable_cache(() => loadGroups(exam, forTest), ["question-stats", String(exam), String(forTest)], { revalidate: 300 })();

async function loadGroups(exam: Exam | null, forTest: boolean) {
  const db = await getDb();
  type Key = { subject: string; origin: string; year: number | null; slot: number | null; set: string; topic: string; difficulty: string };
  const groups = await db
    .collection("questions")
    .aggregate<{ _id: Key; count: number }>([
      { $match: buildQuestionFilter({ exam, forTest }) },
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
  return groups;
}

// Every slot-type tag in use (e.g. "CET 2024 Slot 1 · Logical Reasoning · Venn diagrams").
const cachedSlotTypes = (exam: Exam | null) => unstable_cache(async () => {
  const db = await getDb();
  const values = await db.collection("questions").distinct("slotTypes", buildQuestionFilter({ exam }));
  return (values as string[]).sort();
}, ["question-slot-types", String(exam)], { revalidate: 300 })();

function buildStats(groups: Awaited<ReturnType<typeof loadGroups>>, slotTypes: string[]) {
  type Key = { subject: string; origin: string; year: number | null; slot: number | null; set: string; topic: string; difficulty: string };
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
  return NextResponse.json({ total, byTopic, rows, sets, slotTypes });
}
