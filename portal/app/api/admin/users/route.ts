import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { ObjectId } from "mongodb";
import { getSession } from "@/lib/auth";
import { getDb } from "@/lib/db";

async function requireAdmin() {
  const session = await getSession();
  if (!session) return { error: NextResponse.json({ error: "unauthorized" }, { status: 401 }) };
  if (session.role !== "admin") return { error: NextResponse.json({ error: "admin only" }, { status: 403 }) };
  return { session };
}

// Admin: list all accounts (no password hashes).
export async function GET() {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const db = await getDb();
  const users = await db.collection("users").find({}, { projection: { passwordHash: 0 } }).sort({ role: 1, name: 1 }).toArray();
  return NextResponse.json(
    users.map((u) => ({ id: u._id.toString(), name: u.name, email: u.email, mobile: u.mobile, role: u.role })),
  );
}

// Admin: reset any account's password. Body: { userId, password }
export async function POST(req: Request) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const body = await req.json().catch(() => null);
  const userId = String(body?.userId ?? "");
  const password = String(body?.password ?? "");
  if (!ObjectId.isValid(userId)) return NextResponse.json({ error: "Unknown user" }, { status: 400 });
  if (password.length < 6) return NextResponse.json({ error: "Password must be at least 6 characters" }, { status: 400 });

  const db = await getDb();
  const res = await db.collection("users").updateOne(
    { _id: new ObjectId(userId) },
    { $set: { passwordHash: await bcrypt.hash(password, 10), updatedAt: new Date() } },
  );
  if (res.matchedCount === 0) return NextResponse.json({ error: "Unknown user" }, { status: 404 });
  return NextResponse.json({ ok: true });
}
