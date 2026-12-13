import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { DIFFICULTIES, findQuestions, type Difficulty } from "@/lib/questions";
import { currentExam } from "@/lib/exam";

// Browse questions: ?subjects=&origins=&years=&slots=&sets=&topics=&difficulties= (comma-separated).
// Answers and solutions are NOT returned here; they appear in tests and the PDF.
export async function GET(req: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const url = new URL(req.url);
  const list = (k: string) => (url.searchParams.get(k) ?? "").split(",").filter(Boolean);
  const difficulties = list("difficulties").filter((d): d is Difficulty => (DIFFICULTIES as readonly string[]).includes(d));

  const all = await findQuestions({
    subjects: list("subjects"),
    origins: list("origins"),
    years: list("years"),
    slots: list("slots"),
    sets: list("sets"),
    topics: list("topics"),
    difficulties,
    exam: await currentExam(),
  });
  return NextResponse.json({
    count: all.length,
    questions: all.slice(0, 500).map((q) => ({
      id: q.id,
      subject: q.subject ?? "Unlabelled",
      origin: q.origin ?? "Unlabelled",
      year: q.year ? String(q.year) : "",
      slot: q.slot ? String(q.slot) : "",
      set: q.set ?? "Unlabelled",
      topic: q.topic,
      subtopic: q.subtopic,
      difficulty: q.difficulty,
      question: q.question,
      options: q.options,
    })),
  });
}
