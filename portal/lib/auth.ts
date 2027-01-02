import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { ObjectId } from "mongodb";
import { getDb } from "@/lib/db";

export const SESSION_COOKIE = "session";
const MAX_AGE_SECONDS = 30 * 24 * 60 * 60; // stay signed in for 30 days

export type Role = "admin" | "student";
export type Session = { userId: string; name: string; role: Role };

function secretKey(): Uint8Array {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("AUTH_SECRET must be set and at least 32 characters long.");
  }
  return new TextEncoder().encode(secret);
}

export async function createSession(userId: string, name: string, role: Role) {
  const token = await new SignJWT({ name, role })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE_SECONDS}s`)
    .sign(secretKey());

  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE_SECONDS,
  });
}

export async function clearSession() {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}

export async function getSession(): Promise<Session | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secretKey());
    const userId = String(payload.sub);
    // Name and role come from the database, so a login made before a rename still shows the right person.
    const fallback = { userId, name: String(payload.name ?? ""), role: (payload.role === "admin" ? "admin" : "student") as Role };
    if (!ObjectId.isValid(userId)) return fallback;
    const db = await getDb();
    const user = await db.collection("users").findOne({ _id: new ObjectId(userId) }, { projection: { name: 1, role: 1 } });
    if (!user) return fallback;
    return {
      userId,
      name: String(user.name ?? fallback.name),
      role: user.role === "admin" ? "admin" : "student",
    };
  } catch {
    return null;
  }
}
