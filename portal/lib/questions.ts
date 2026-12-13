import type { Filter, Document } from "mongodb";
import { getDb } from "@/lib/db";

export const DIFFICULTIES = ["easy", "moderate", "difficult"] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

export type Question = {
  id: string;
  topic: string;
  subtopic?: string;
  difficulty: Difficulty;
  question: string;
  options: string[];
  answer: number; // index 0-3 of the correct option
  solution: string;
  tricks?: string;
  source?: string;
  set?: string; // which set the question belongs to, e.g. "CET 2026 Slot 1 - Abstract Reasoning"
};

export type Filters = { topics?: string[]; difficulties?: Difficulty[]; sets?: string[] };

export function buildQuestionFilter(filters: Filters): Filter<Document> {
  const q: Filter<Document> = {};
  if (filters.topics?.length) q.topic = { $in: filters.topics };
  if (filters.difficulties?.length) q.difficulty = { $in: filters.difficulties };
  if (filters.sets?.length) q.set = { $in: filters.sets };
  return q;
}

export async function findQuestions(filters: Filters): Promise<Question[]> {
  const db = await getDb();
  const docs = await db
    .collection("questions")
    .find(buildQuestionFilter(filters), { projection: { _id: 0, sourceFile: 0, updatedAt: 0 } })
    .sort({ topic: 1, difficulty: 1, id: 1 })
    .toArray();
  return docs as unknown as Question[];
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
