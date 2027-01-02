import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { getSession } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { avatarFor, personOf } from "@/lib/social";

// My profile: name, email, mobile, photo and the notification setting.
export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const db = await getDb();
  const user = ObjectId.isValid(session.userId)
    ? await db.collection("users").findOne({ _id: new ObjectId(session.userId) }, { projection: { email: 1, mobile: 1, notifications: 1 } })
    : null;
  const person = personOf(session.name);
  return NextResponse.json({
    name: session.name,
    role: session.role,
    person,
    avatar: avatarFor(person),
    email: user?.email ?? null,
    mobile: user?.mobile ?? null,
    notifications: user?.notifications !== false,
    canChangeNotifications: session.role === "admin",
  });
}

// Only an admin can change the notification setting. Students cannot.
export async function PATCH(req: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (session.role !== "admin") return NextResponse.json({ error: "Only the admin can change notification settings" }, { status: 403 });
  const body = await req.json().catch(() => ({}));
  if (typeof body?.notifications !== "boolean") return NextResponse.json({ error: "notifications must be true or false" }, { status: 400 });
  const db = await getDb();
  await db.collection("users").updateOne({ _id: new ObjectId(session.userId) }, { $set: { notifications: body.notifications } });
  return NextResponse.json({ ok: true });
}
