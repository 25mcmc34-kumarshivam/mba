import type { Db } from "mongodb";

// The two people in this portal. Shivam has two logins (admin and student); both count as Shivam.
export const PEOPLE = ["Shivam", "Minakshi"] as const;
export type Person = (typeof PEOPLE)[number];

export function personOf(name: string): Person | "Other" {
  const n = name.toLowerCase();
  if (n.includes("shivam")) return "Shivam";
  if (n.includes("minakshi")) return "Minakshi";
  return "Other";
}

// Day key in India time (IST), e.g. "2027-01-02".
export function dateKeyOf(d: Date): string {
  return new Date(d.getTime() + 330 * 60_000).toISOString().slice(0, 10);
}
export function todayKey(): string {
  return dateKeyOf(new Date());
}

// A running timer whose heartbeat stopped for over 2 minutes (browser closed) ends at its last heartbeat.
export const STALE_MS = 2 * 60_000;

export async function closeStaleSessions(db: Db, userId: string) {
  const sessions = db.collection("study_sessions");
  const open = await sessions.find({ userId, endedAt: null }).toArray();
  for (const s of open) {
    const last = new Date(s.lastBeat ?? s.startedAt);
    if (Date.now() - last.getTime() > STALE_MS) {
      const durationSec = Math.max(0, Math.round((last.getTime() - new Date(s.startedAt).getTime()) / 1000));
      await sessions.updateOne({ _id: s._id }, { $set: { endedAt: last, durationSec, dateKey: dateKeyOf(new Date(s.startedAt)) } });
    }
  }
}

// Profile photos in /public/profiles.
export function avatarFor(person: string): string | null {
  if (person === "Shivam") return "/profiles/shivam.jpg";
  if (person === "Minakshi") return "/profiles/minakshi.webp";
  return null;
}
