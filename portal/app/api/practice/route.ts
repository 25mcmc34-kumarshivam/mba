import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { getDb } from "@/lib/db";

// Slot practice questions (origin "Slot practice"). Answers and solutions are NOT returned here;
// they come from /api/practice/answer when the student asks for them.
//   GET ?meta=1                      -> papers, subjects and topics with counts
//   GET ?paper=&subject=&topic=&difficulty=&page=&size=  -> questions
const ORIGIN = "Slot practice";

export async function GET(req: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const db = await getDb();
  const col = db.collection("questions");
  const url = new URL(req.url);

  if (url.searchParams.get("meta")) {
    const rows = await col
      .aggregate([
        { $match: { origin: ORIGIN } },
        { $group: { _id: { paper: "$paper", subject: "$subject", topic: "$topic" }, n: { $sum: 1 } } },
        { $sort: { "_id.paper": 1, "_id.subject": 1, "_id.topic": 1 } },
      ])
      .toArray();
    return NextResponse.json({
      papers: [...new Set(rows.map((r) => r._id.paper))],
      rows: rows.map((r) => ({ paper: r._id.paper, subject: r._id.subject, topic: r._id.topic, count: r.n })),
    });
  }

  const filter: Record<string, unknown> = { origin: ORIGIN };
  for (const k of ["paper", "subject", "topic"] as const) {
    const v = url.searchParams.get(k);
    if (v) filter[k] = v;
  }
  const diff = url.searchParams.get("difficulty");
  if (diff) filter.difficulty = diff;

  const size = Math.min(Math.max(Number(url.searchParams.get("size")) || 25, 1), 100);
  const page = Math.max(Number(url.searchParams.get("page")) || 1, 1);
  const [count, docs] = await Promise.all([
    col.countDocuments(filter),
    col
      .find(filter, { projection: { _id: 0, id: 1, paper: 1, subject: 1, topic: 1, difficulty: 1, question: 1, options: 1, image: 1, imageContinued: 1 } })
      .sort({ id: 1 })
      .skip((page - 1) * size)
      .limit(size)
      .toArray(),
  ]);
  return NextResponse.json({ count, page, size, questions: docs });
}
