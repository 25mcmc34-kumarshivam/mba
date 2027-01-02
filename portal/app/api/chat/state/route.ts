import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { getSession } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { personOf } from "@/lib/social";

// Someone counts as online if their portal was open within the last 90 seconds.
const ONLINE_MS = 90_000;

function partnerOf(me: string) {
  return me === "Minakshi" ? "Shivam" : "Minakshi";
}

// Presence, read receipts and unread count for the chat.
export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const db = await getDb();
  const me = personOf(session.name);
  const partner = partnerOf(me);
  const states = await db.collection("chat_state").find({ _id: { $in: [me, partner] } } as never).toArray();
  const mine = states.find((s) => String(s._id) === me);
  const theirs = states.find((s) => String(s._id) === partner);

  // Unread = messages from the other person newer than the last one I read.
  // First visit (nothing read yet): everything from the other person counts as unread.
  const myRead: string | null = mine?.lastReadId ?? null;
  const filter = myRead && ObjectId.isValid(myRead)
    ? { person: partner, _id: { $gt: new ObjectId(myRead) } }
    : { person: partner };
  const unread = await db.collection("messages").countDocuments(filter);

  const seenAt = theirs?.lastSeen ? new Date(theirs.lastSeen) : null;
  return NextResponse.json({
    me,
    partner,
    partnerOnline: !!seenAt && Date.now() - seenAt.getTime() < ONLINE_MS,
    partnerLastSeen: seenAt ? seenAt.toISOString() : null,
    partnerReadId: theirs?.lastReadId ?? null,
    unread,
  });
}

// Heartbeat (I am online now). Optional { read: <message id> } marks messages up to that id as read by me.
export async function POST(req: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const me = personOf(session.name);
  const db = await getDb();
  const set: Record<string, unknown> = { lastSeen: new Date() };
  if (typeof body?.read === "string" && ObjectId.isValid(body.read)) {
    const cur = await db.collection("chat_state").findOne({ _id: me } as never);
    // Hex ids of the same length compare correctly as strings, so the read marker only moves forward.
    if (!cur?.lastReadId || body.read > cur.lastReadId) set.lastReadId = body.read;
  }
  await db.collection("chat_state").updateOne({ _id: me } as never, { $set: set }, { upsert: true });
  return NextResponse.json({ ok: true });
}
