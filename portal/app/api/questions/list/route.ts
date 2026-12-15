import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { DIFFICULTIES, findQuestionPage, type Difficulty } from "@/lib/questions";
import { currentExam } from "@/lib/exam";

// Browse questions: ?subjects=&origins=&years=&slots=&sets=&topics=&slotTypes=&difficulties= (comma-separated).
// Answers and solutions are NOT returned here; they appear in tests and the PDF.
export async function GET(req: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const url = new URL(req.url);
  const list = (k: string) => (url.searchParams.get(k) ?? "").split(",").filter(Boolean);
  const difficulties = list("difficulties").filter((d): d is Difficulty => (DIFFICULTIES as readonly string[]).includes(d));

  const size = Math.min(Math.max(Number(url.searchParams.get("size")) || 25, 1), 100);
  const page = Math.max(Number(url.searchParams.get("page")) || 1, 1);
  const { total, docs } = await findQuestionPage({
    subjects: list("subjects"),
    origins: list("origins"),
    years: list("years"),
    slots: list("slots"),
    sets: list("sets"),
    topics: list("topics"),
    slotTypes: list("slotTypes"),
    difficulties,
    exam: await currentExam(),
  }, page, size);
  return NextResponse.json({
    count: total,
    page,
    size,
    questions: docs.map((q) => ({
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
      slotTypes: q.slotTypes ?? [],
    })),
  });
}
