import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { getSession } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { avatarFor, personOf } from "@/lib/social";

// The signed-in person: name, role, photo and the notification setting (on unless an admin turns it off).
export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const db = await getDb();
  const user = ObjectId.isValid(session.userId)
    ? await db.collection("users").findOne({ _id: new ObjectId(session.userId) }, { projection: { notifications: 1 } })
    : null;
  const person = personOf(session.name);
  return NextResponse.json({
    name: session.name,
    role: session.role,
    person,
    avatar: avatarFor(person),
    notifications: user?.notifications !== false,
  });
}
