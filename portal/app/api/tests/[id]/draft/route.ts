import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { getSession } from "@/lib/auth";
import { getDb } from "@/lib/db";

// Saves in-progress answers so a refresh or a closed tab never loses work.
export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { id } = await params;
  if (!ObjectId.isValid(id)) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await req.json().catch(() => null);
  const answers = body?.answers && typeof body.answers === "object" ? body.answers : {};

  const db = await getDb();
  const res = await db.collection("tests").updateOne(
    { _id: new ObjectId(id), userId: session.userId, status: "in_progress" },
    { $set: { draft: answers, updatedAt: new Date() } },
  );
  if (res.matchedCount === 0) return NextResponse.json({ error: "Test is closed or not found" }, { status: 409 });
  return NextResponse.json({ ok: true });
}
