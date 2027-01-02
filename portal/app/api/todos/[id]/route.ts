import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { getSession } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { personOf, todayKey } from "@/lib/social";

type Ctx = { params: Promise<{ id: string }> };

async function mine(id: string, person: string) {
  if (!ObjectId.isValid(id)) return null;
  const db = await getDb();
  const item = await db.collection("todos").findOne({ _id: new ObjectId(id), person });
  return item ? { db, item } : null;
}

// Tick or untick my item; or carry a backlog item into today; or drop it.
export async function PATCH(req: Request, ctx: Ctx) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await ctx.params;
  const me = personOf(session.name);
  const found = await mine(id, me);
  if (!found) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const { db, item } = found;
  const body = await req.json().catch(() => ({}));
  const col = db.collection("todos");

  if (body?.action === "carry") {
    const today = todayKey();
    const copy = await col.insertOne({
      person: me,
      userId: session.userId,
      dateKey: today,
      text: item.text,
      done: false,
      createdAt: new Date(),
      doneAt: null,
      carriedFrom: item.dateKey,
    });
    await col.updateOne({ _id: item._id }, { $set: { movedTo: copy.insertedId.toString() } });
    return NextResponse.json({ ok: true, id: copy.insertedId.toString() });
  }
  if (body?.action === "drop") {
    await col.updateOne({ _id: item._id }, { $set: { dropped: true } });
    return NextResponse.json({ ok: true });
  }
  if (typeof body?.done === "boolean") {
    await col.updateOne({ _id: item._id }, { $set: { done: body.done, doneAt: body.done ? new Date() : null } });
    return NextResponse.json({ ok: true });
  }
  return NextResponse.json({ error: "Nothing to change" }, { status: 400 });
}

export async function DELETE(_req: Request, ctx: Ctx) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await ctx.params;
  const found = await mine(id, personOf(session.name));
  if (!found) return NextResponse.json({ error: "Not found" }, { status: 404 });
  await found.db.collection("todos").deleteOne({ _id: found.item._id });
  return NextResponse.json({ ok: true });
}
