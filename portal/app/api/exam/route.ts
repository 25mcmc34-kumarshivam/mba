import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getSession } from "@/lib/auth";
import { EXAMS, currentExam } from "@/lib/exam";

// GET returns the chosen exam. POST { exam: "CET" | "CMAT" | null } sets it (null clears it).
export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  return NextResponse.json({ exam: await currentExam() });
}

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => null);
  const store = await cookies();
  const exam = body?.exam;
  if (exam === null) {
    store.delete("exam");
    return NextResponse.json({ exam: null });
  }
  if (!(EXAMS as readonly string[]).includes(exam)) {
    return NextResponse.json({ error: "exam must be CET or CMAT" }, { status: 400 });
  }
  store.set("exam", exam, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  return NextResponse.json({ exam });
}
