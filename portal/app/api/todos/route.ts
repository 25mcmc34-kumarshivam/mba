import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { PEOPLE, personOf, todayKey } from "@/lib/social";

// Today's list for both people (each person edits only their own), plus my backlog from earlier days.
export async function GET(req: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const me = personOf(session.name);
  const param = new URL(req.url).searchParams.get("date");
  const date = param && /^\d{4}-\d{2}-\d{2}$/.test(param) ? param : todayKey();
  const db = await getDb();
  const col = db.collection("todos");
  const [dayItems, backlog] = await Promise.all([
    col.find({ dateKey: date }).sort({ createdAt: 1 }).toArray(),
    me === "Other" ? Promise.resolve([]) : col.find({ person: me, dateKey: { $lt: date }, done: false, dropped: { $ne: true }, movedTo: { $exists: false } }).sort({ dateKey: -1, createdAt: 1 }).toArray(),
  ]);
  const view = (t: Record<string, unknown>) => ({
    id: String(t._id),
    person: t.person,
    text: t.text,
    done: Boolean(t.done),
    dateKey: t.dateKey,
    carriedFrom: t.carriedFrom ?? null,
  });
  return NextResponse.json({
    me,
    date,
    today: Object.fromEntries(PEOPLE.map((p) => [p, dayItems.filter((t) => t.person === p).map(view)])),
    backlog: backlog.map(view),
  });
}

// Add an item to my list for the chosen day (default today).
export async function POST(req: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const me = personOf(session.name);
  if (me === "Other") return NextResponse.json({ error: "Only Shivam or Minakshi can write a list" }, { status: 403 });
  const body = await req.json().catch(() => ({}));
  const text = typeof body?.text === "string" ? body.text.trim().slice(0, 300) : "";
  if (!text) return NextResponse.json({ error: "Write something first" }, { status: 400 });
  const date = typeof body?.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.date) ? body.date : todayKey();
  const db = await getDb();
  const r = await db.collection("todos").insertOne({
    person: me,
    userId: session.userId,
    dateKey: date,
    text,
    done: false,
    createdAt: new Date(),
    doneAt: null,
  });
  return NextResponse.json({ id: r.insertedId.toString() });
}
