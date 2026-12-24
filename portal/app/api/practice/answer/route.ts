import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { getDb } from "@/lib/db";

// The answer, solution and reasons for one slot-practice question, returned only when asked for.
export async function GET(req: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const id = new URL(req.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "missing id" }, { status: 400 });

  const db = await getDb();
  const doc = await db.collection("questions").findOne(
    { id, origin: "Slot practice" },
    { projection: { _id: 0, id: 1, answer: 1, solution: 1, whyNot: 1, concept: 1, pyqRef: 1, tricks: 1 } },
  );
  if (!doc) return NextResponse.json({ error: "not found" }, { status: 404 });
  return NextResponse.json(doc);
}
