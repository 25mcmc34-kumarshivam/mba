import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { getSession } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { scoreAnswers, type Question } from "@/lib/questions";

// Scores a test and stores it permanently as an attempt. Submitting twice returns the same attempt.
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { id } = await params;
  if (!ObjectId.isValid(id)) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await req.json().catch(() => null);
  const answers: Record<string, number | null> =
    body?.answers && typeof body.answers === "object" ? body.answers : {};
  const timeTakenSec = Math.max(0, Math.round(Number(body?.timeTakenSec) || 0));

  const db = await getDb();
  const tests = db.collection("tests");
  const test = await tests.findOne({ _id: new ObjectId(id), userId: session.userId });
  if (!test) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (test.status === "submitted" && test.attemptId) {
    return NextResponse.json({ attemptId: test.attemptId, alreadySubmitted: true });
  }

  // Load only this test's questions. Loading the whole bank on every submit was slow and made submit hang.
  const ids = (test.questionIds as string[]) ?? [];
  const docs = (await db
    .collection("questions")
    .find({ id: { $in: ids } }, { projection: { _id: 0, sourceFile: 0, updatedAt: 0 } })
    .toArray()) as unknown as Question[];
  const byId = new Map(docs.map((q) => [q.id, q]));
  const questions = ids.map((qid) => byId.get(qid)).filter(Boolean) as Question[];
  const scored = scoreAnswers(questions, answers);

  const now = new Date();
  const attempt = await db.collection("attempts").insertOne({
    userId: session.userId,
    testId: id,
    title: test.title,
    mode: test.mode,
    exam: test.exam ?? "CET",
    filters: test.filters,
    timeTakenSec,
    timeLimitMin: test.timeLimitMin,
    ...scored,
    submittedAt: now,
  });

  await tests.updateOne(
    { _id: new ObjectId(id) },
    { $set: { status: "submitted", attemptId: attempt.insertedId.toString(), draft: answers, updatedAt: now } },
  );

  return NextResponse.json({ attemptId: attempt.insertedId.toString(), score: scored.score, total: scored.total });
}
