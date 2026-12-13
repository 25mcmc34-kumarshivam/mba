import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { getSession } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { DIFFICULTIES, findQuestions, type Difficulty, type Question } from "@/lib/questions";
import { buildQuestionPdf } from "@/lib/pdf";

// Two ways to download a PDF:
//   /api/pdf?attemptId=...            -> the questions of one past attempt, with your answers marked
//   /api/pdf?topics=a,b&difficulties=easy,moderate&limit=50 -> any set from the question bank
export async function GET(req: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const url = new URL(req.url);
  const attemptId = url.searchParams.get("attemptId");

  let questions: Question[];
  let title: string;
  let chosen: Record<string, number | null> | undefined;

  if (attemptId) {
    if (!ObjectId.isValid(attemptId)) return NextResponse.json({ error: "Not found" }, { status: 404 });
    const db = await getDb();
    const attempt = await db.collection("attempts").findOne({ _id: new ObjectId(attemptId), userId: session.userId });
    if (!attempt) return NextResponse.json({ error: "Not found" }, { status: 404 });

    const all = await findQuestions({});
    const byId = new Map(all.map((q) => [q.id, q]));
    questions = (attempt.results as { questionId: string }[])
      .map((r) => byId.get(r.questionId))
      .filter((q): q is Question => Boolean(q));
    chosen = Object.fromEntries((attempt.results as { questionId: string; chosen: number | null }[]).map((r) => [r.questionId, r.chosen]));
    title = `${attempt.title} - ${attempt.score}/${attempt.total}`;
  } else {
    const topics = (url.searchParams.get("topics") ?? "").split(",").filter(Boolean);
    const difficulties = (url.searchParams.get("difficulties") ?? "")
      .split(",")
      .filter((d): d is Difficulty => (DIFFICULTIES as readonly string[]).includes(d));
    const limit = Math.min(Math.max(Number(url.searchParams.get("limit")) || 500, 1), 1000);
    const list = (k: string) => (url.searchParams.get(k) ?? "").split(",").filter(Boolean);
    questions = (await findQuestions({
      topics,
      difficulties,
      sets: list("sets"),
      subjects: list("subjects"),
      origins: list("origins"),
      years: list("years"),
      slots: list("slots"),
    })).slice(0, limit);
    if (questions.length === 0) return NextResponse.json({ error: "No questions match" }, { status: 404 });
    title = `MBA Prep - ${topics.length ? topics.join(", ") : "All topics"}${difficulties.length ? ` (${difficulties.join(", ")})` : ""}`;
  }

  const pdf = await buildQuestionPdf(title, questions, chosen);
  const filename = `${title.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").slice(0, 80) || "questions"}.pdf`;
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
