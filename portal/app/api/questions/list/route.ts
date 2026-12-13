import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { DIFFICULTIES, findQuestions, type Difficulty } from "@/lib/questions";

// Browse questions with filters: ?set=a,b&topic=x,y&difficulty=easy,moderate.
// Answers and solutions are NOT returned here; they appear in tests and the PDF.
export async function GET(req: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const url = new URL(req.url);
  const sets = (url.searchParams.get("set") ?? "").split(",").filter(Boolean);
  const topics = (url.searchParams.get("topic") ?? "").split(",").filter(Boolean);
  const difficulties = (url.searchParams.get("difficulty") ?? "")
    .split(",")
    .filter((d): d is Difficulty => (DIFFICULTIES as readonly string[]).includes(d));

  const all = await findQuestions({ sets, topics, difficulties });
  return NextResponse.json({
    count: all.length,
    questions: all.slice(0, 500).map((q) => ({
      id: q.id,
      set: q.set ?? "Unlabelled",
      topic: q.topic,
      subtopic: q.subtopic,
      difficulty: q.difficulty,
      question: q.question,
      options: q.options,
    })),
  });
}
