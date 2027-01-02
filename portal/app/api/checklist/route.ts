import { NextResponse } from "next/server";
import { unstable_cache } from "next/cache";
import { getSession } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { PEOPLE, personOf } from "@/lib/social";
import { loadChecklistStructure } from "@/lib/checklist";

const structure = unstable_cache(async () => loadChecklistStructure(await getDb()), ["checklist-structure"], { revalidate: 600 });

// The chapter structure, my ticks, and each person's percentage done (the partner sees only the percentage).
export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const me = personOf(session.name);
  const db = await getDb();
  const subjects = await structure();
  const ticks = await db.collection("checklist_ticks").find({}).toArray();
  const doneBy: Record<string, Set<string>> = { Shivam: new Set(), Minakshi: new Set() };
  for (const t of ticks) if (t.done && doneBy[t.person]) doneBy[t.person].add(t.itemId);
  const totalItems = subjects.reduce((s, sub) => s + sub.topics.reduce((a, t) => a + t.items.length, 0), 0);
  const pct = Object.fromEntries(PEOPLE.map((p) => [p, totalItems ? Math.round((doneBy[p].size / totalItems) * 100) : 0]));
  return NextResponse.json({ me, subjects, mine: [...(doneBy[me as "Shivam"] ?? new Set())], pct, totalItems });
}

// Tick or untick one item for me. itemId = "subject|topic|item key".
export async function POST(req: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const me = personOf(session.name);
  if (me === "Other") return NextResponse.json({ error: "Only Shivam or Minakshi can tick" }, { status: 403 });
  const body = await req.json().catch(() => ({}));
  const itemId = typeof body?.itemId === "string" ? body.itemId.slice(0, 300) : "";
  if (!itemId) return NextResponse.json({ error: "itemId is required" }, { status: 400 });
  const db = await getDb();
  await db.collection("checklist_ticks").updateOne(
    { person: me, itemId },
    { $set: { done: Boolean(body?.done), updatedAt: new Date() } },
    { upsert: true },
  );
  return NextResponse.json({ ok: true });
}
