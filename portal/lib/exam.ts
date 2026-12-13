import { cookies } from "next/headers";

export const EXAMS = ["CET", "CMAT"] as const;
export type Exam = (typeof EXAMS)[number];

// The exam the user picked on the home screen, stored in a cookie. null = not chosen yet.
export async function currentExam(): Promise<Exam | null> {
  const v = (await cookies()).get("exam")?.value;
  return v === "CET" || v === "CMAT" ? v : null;
}

// Mongo filter for records tagged with an exam. Records made before tagging were all CET.
export function examFilter(exam: Exam | null): Record<string, unknown> {
  if (exam === "CMAT") return { exam: "CMAT" };
  if (exam === "CET") return { exam: { $ne: "CMAT" } };
  return {};
}
