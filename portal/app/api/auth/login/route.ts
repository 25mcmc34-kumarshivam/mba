import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { getDb } from "@/lib/db";
import { createSession, type Role } from "@/lib/auth";
import { normalizeIdentifier } from "@/lib/identity";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const identifier = String(body?.identifier ?? "").trim();
  const password = String(body?.password ?? "");

  if (!identifier || !password) {
    return NextResponse.json({ error: "Enter your email or mobile number and password" }, { status: 400 });
  }

  const { email, mobile } = normalizeIdentifier(identifier);
  const or = [...(email ? [{ email }] : []), ...(mobile ? [{ mobile }] : [])];
  if (or.length === 0) {
    return NextResponse.json({ error: "Enter a valid email or mobile number" }, { status: 400 });
  }

  const db = await getDb();
  const user = await db.collection("users").findOne({ $or: or });
  const valid = user ? await bcrypt.compare(password, user.passwordHash) : false;

  if (!user || !valid) {
    return NextResponse.json({ error: "Wrong email/mobile or password" }, { status: 401 });
  }

  await createSession(user._id.toString(), user.name ?? "", (user.role === "admin" ? "admin" : "student") as Role);
  return NextResponse.json({ ok: true });
}
