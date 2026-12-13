import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { getSession } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { findQuestions, type Question } from "@/lib/questions";

// Full review of one attempt: questions, the user's answers, correct answers and solutions.
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { id } = await params;
  if (!ObjectId.isValid(id)) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const db = await getDb();
  const attempt = await db.collection("attempts").findOne({ _id: new ObjectId(id), userId: session.userId });
  if (!attempt) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const all = await findQuestions({});
  const byId = new Map<string, Question>(all.map((q) => [q.id, q]));
  const questions = attempt.results
    .map((r: { questionId: string }) => byId.get(r.questionId))
    .filter((q: Question | undefined): q is Question => Boolean(q));

  return NextResponse.json({
    id,
    title: attempt.title,
    mode: attempt.mode,
    score: attempt.score,
    total: attempt.total,
    attempted: attempt.attempted,
    percent: attempt.percent,
    timeTakenSec: attempt.timeTakenSec,
    submittedAt: attempt.submittedAt,
    results: attempt.results,
    questions,
  });
}
