import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { DIFFICULTIES, findQuestions, shuffle, type Difficulty } from "@/lib/questions";
import { currentExam } from "@/lib/exam";

// Creates a new test every time (unlimited tests). Body:
// { topics: string[], difficulties: Difficulty[], count: number, mode: "practice" | "timed",
//   timeLimitMin?: number, unseenFirst?: boolean }
export async function POST(req: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const topics: string[] = Array.isArray(body?.topics) ? body.topics : [];
  const difficulties: Difficulty[] = (Array.isArray(body?.difficulties) ? body.difficulties : []).filter(
    (d: string) => (DIFFICULTIES as readonly string[]).includes(d),
  );
  const count = Math.min(Math.max(Number(body?.count) || 20, 1), 200);
  const mode = body?.mode === "timed" ? "timed" : "practice";
  const timeLimitMin = mode === "timed" ? Math.min(Math.max(Number(body?.timeLimitMin) || 30, 1), 300) : null;
  const unseenFirst = Boolean(body?.unseenFirst);
  const pick = (k: string): string[] => (Array.isArray(body?.[k]) ? body[k].map(String) : []);
  const sets = pick("sets");
  const subjects = pick("subjects");
  const origins = pick("origins");
  const years = pick("years");
  const slots = pick("slots");

  const exam = await currentExam();
  const pool = await findQuestions({ topics, difficulties, sets, subjects, origins, years, slots, exam, forTest: true });
  if (pool.length === 0) {
    return NextResponse.json({ error: "No questions match these filters yet." }, { status: 400 });
  }

  let picked;
  if (unseenFirst) {
    // Prefer questions this user has never been served, then fill with repeats.
    const db = await getDb();
    const seenIds = new Set<string>(
      await db.collection("tests").distinct("questionIds", { userId: session.userId }),
    );
    const unseen = shuffle(pool.filter((q) => !seenIds.has(q.id)));
    const seen = shuffle(pool.filter((q) => seenIds.has(q.id)));
    picked = [...unseen, ...seen].slice(0, count);
  } else {
    picked = shuffle(pool).slice(0, count);
  }

  const db = await getDb();
  const now = new Date();
  const title = `${mode === "timed" ? "Timed" : "Practice"} test - ${picked.length} questions`;
  const result = await db.collection("tests").insertOne({
    userId: session.userId,
    title,
    mode,
    exam: exam ?? "CET",
    timeLimitMin,
    filters: { topics, difficulties, sets, subjects, origins, years, slots },
    questionIds: picked.map((q) => q.id),
    draft: {},
    status: "in_progress",
    attemptId: null,
    createdAt: now,
    updatedAt: now,
  });

  return NextResponse.json({ id: result.insertedId.toString(), count: picked.length, requested: count });
}
