import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { getSession } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { findQuestions, type Question } from "@/lib/questions";

// Returns a test for the logged-in user. Answers and solutions are NOT sent while the test is open.
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { id } = await params;
  if (!ObjectId.isValid(id)) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const db = await getDb();
  const test = await db.collection("tests").findOne({ _id: new ObjectId(id), userId: session.userId });
  if (!test) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const all = await findQuestions({});
  const byId = new Map<string, Question>(all.map((q) => [q.id, q]));
  const questions = (test.questionIds as string[])
    .map((qid) => byId.get(qid))
    .filter((q): q is Question => Boolean(q))
    .map(({ answer: _answer, solution: _solution, tricks: _tricks, ...safe }) => safe);

  return NextResponse.json({
    id,
    title: test.title,
    mode: test.mode,
    timeLimitMin: test.timeLimitMin,
    status: test.status,
    attemptId: test.attemptId,
    draft: test.draft ?? {},
    questions,
  });
}
