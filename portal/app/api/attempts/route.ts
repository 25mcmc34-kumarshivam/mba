import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { currentExam, examFilter } from "@/lib/exam";

// Every attempt this user has ever submitted, oldest first (used for progress graphs).
export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const db = await getDb();
  const attempts = await db
    .collection("attempts")
    .find({ userId: session.userId, ...examFilter(await currentExam()) })
    .sort({ submittedAt: 1 })
    .toArray();

  return NextResponse.json(
    attempts.map((a) => ({
      id: a._id.toString(),
      testId: a.testId,
      title: a.title,
      mode: a.mode,
      score: a.score,
      total: a.total,
      attempted: a.attempted,
      percent: a.percent,
      timeTakenSec: a.timeTakenSec,
      submittedAt: a.submittedAt,
      results: a.results,
    })),
  );
}
