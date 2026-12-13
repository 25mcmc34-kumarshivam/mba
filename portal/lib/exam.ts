import { cookies } from "next/headers";

export const EXAMS = ["CET", "CMAT"] as const;
export type Exam = (typeof EXAMS)[number];

// The exam the user picked on the home screen, stored in a cookie. null = not chosen yet.
export async function currentExam(): Promise<Exam | null> {
  const v = (await cookies()).get("exam")?.value;
  return v === "CET" || v === "CMAT" ? v : null;
}
