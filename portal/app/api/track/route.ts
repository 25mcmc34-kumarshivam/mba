import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { dateKeyOf, personOf } from "@/lib/social";

// Time spent on the portal ("portal") or inside a test ("test"), sent every 30 seconds while the tab is visible.
export async function POST(req: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const area = body?.area === "test" ? "test" : "portal";
  const seconds = Math.min(60, Math.max(0, Math.round(Number(body?.seconds) || 0)));
  if (seconds === 0) return NextResponse.json({ ok: true });
  const db = await getDb();
  await db.collection("time_logs").updateOne(
    { userId: session.userId, dateKey: dateKeyOf(new Date()), area },
    { $inc: { seconds }, $setOnInsert: { person: personOf(session.name) } },
    { upsert: true },
  );
  return NextResponse.json({ ok: true });
}
