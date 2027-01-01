import type { Filter, Document } from "mongodb";
import { getDb } from "@/lib/db";
import type { Exam } from "@/lib/exam";

export const DIFFICULTIES = ["easy", "moderate", "difficult"] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

export type Question = {
  id: string;
  subject?: string; // e.g. "Abstract Reasoning", "VARC", "DI and Quant"
  origin?: string; // "CET PYQ" | "CMAT PYQ" | "Self-made" | "PDF notes"
  year?: number; // exam year for previous-year questions
  slot?: number; // slot number for previous-year questions
  set?: string; // label built from subject, origin, year and slot
  topic: string;
  subtopic?: string;
  difficulty: Difficulty;
  question: string;
  options: string[];
  answer: number; // index of the correct option
  solution: string;
  tricks?: string;
  source?: string;
  image?: string;
  imageContinued?: string;
  slotTypes?: string[]; // e.g. "CET 2024 Slot 1 · Logical Reasoning · Venn diagrams"
};

// Rows that are not official papers and are kept out of the test portal.
// Self-made and CrossQ material stay out of tests; slot-practice questions can be used in tests.
export const NOT_FOR_TESTS = ["Self-made", "CrossQ practice"];

export type Filters = {
  forTest?: boolean;
  subjects?: string[];
  origins?: string[];
  years?: string[];
  slots?: string[];
  sets?: string[];
  topics?: string[];
  slotTypes?: string[];
  difficulties?: Difficulty[];
  exam?: Exam | null;
};

export function buildQuestionFilter(f: Filters): Filter<Document> {
  const q: Filter<Document> = {};
  if (f.subjects?.length) q.subject = { $in: f.subjects };
  if (f.origins?.length) q.origin = { $in: f.origins };
  else if (f.forTest) q.origin = { $nin: NOT_FOR_TESTS };
  if (f.years?.length) q.year = { $in: f.years.map(Number) };
  if (f.slots?.length) q.slot = { $in: f.slots.map(Number) };
  if (f.sets?.length) q.set = { $in: f.sets };
  if (f.topics?.length) q.topic = { $in: f.topics };
  if (f.slotTypes?.length) q.slotTypes = { $in: f.slotTypes };
  if (f.difficulties?.length) q.difficulty = { $in: f.difficulties };
  // CET questions have no exam field (or exam "CET"); "BOTH" rows (Speed Maths) appear in both exams.
  if (f.exam === "CMAT") q.exam = { $in: ["CMAT", "BOTH"] };
  if (f.exam === "CET") q.exam = { $nin: ["CMAT"] };
  return q;
}

export async function findQuestions(filters: Filters): Promise<Question[]> {
  const db = await getDb();
  const docs = await db
    .collection("questions")
    .find(buildQuestionFilter(filters), { projection: { _id: 0, sourceFile: 0, updatedAt: 0 } })
    .sort({ subject: 1, origin: 1, year: 1, slot: 1, topic: 1, difficulty: 1, id: 1 })
    .toArray();
  return docs as unknown as Question[];
}

// One page of matching questions plus the total count, so only the visible page is loaded.
export async function findQuestionPage(filters: Filters, page: number, size: number): Promise<{ total: number; docs: Question[] }> {
  const db = await getDb();
  const query = buildQuestionFilter(filters);
  const [total, docs] = await Promise.all([
    db.collection("questions").countDocuments(query),
    db
      .collection("questions")
      .find(query, { projection: { _id: 0, sourceFile: 0, updatedAt: 0 } })
      .sort({ subject: 1, origin: 1, year: 1, slot: 1, topic: 1, difficulty: 1, id: 1 })
      .skip((page - 1) * size)
      .limit(size)
      .toArray(),
  ]);
  return { total, docs: docs as unknown as Question[] };
}

export function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function scoreAnswers(questions: Question[], answers: Record<string, number | null>) {
  const results = questions.map((q) => {
    const chosen = answers[q.id] ?? null;
    return {
      questionId: q.id,
      topic: q.topic,
      difficulty: q.difficulty,
      chosen,
      correct: q.answer,
      isCorrect: chosen !== null && chosen === q.answer,
    };
  });
  const score = results.filter((r) => r.isCorrect).length;
  const total = questions.length;
  const attempted = results.filter((r) => r.chosen !== null).length;
  return {
    results,
    score,
    total,
    attempted,
    percent: total ? Math.round((score / total) * 1000) / 10 : 0,
  };
}
