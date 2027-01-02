import type { Db } from "mongodb";
import { PEOPLE, dateKeyOf, personOf, type Person } from "./social";

export type DayStat = {
  studySec: number;
  portalSec: number;
  testSec: number;
  tests: { title: string; score: number; total: number; pct: number; timeTakenSec: number; submittedAt: string }[];
  sessions: { category: string; startedAt: string; endedAt: string | null; durationSec: number }[];
};

export const emptyDay = (): DayStat => ({ studySec: 0, portalSec: 0, testSec: 0, tests: [], sessions: [] });

// Shift a YYYY-MM-DD key by a number of days.
export function shiftKey(key: string, days: number) {
  const d = new Date(`${key}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

// Per person, per day (IST) totals for every day between fromKey and toKey, inclusive.
export async function loadStats(db: Db, fromKey: string, toKey: string): Promise<Record<Person, Record<string, DayStat>>> {
  const users = await db.collection("users").find({}, { projection: { name: 1 } }).toArray();
  const personByUser = new Map<string, Person | "Other">();
  for (const u of users) personByUser.set(u._id.toString(), personOf(String(u.name ?? "")));
  const ids = [...personByUser.keys()];
  const from = new Date(`${fromKey}T00:00:00+05:30`);
  const to = new Date(`${toKey}T23:59:59.999+05:30`);
  const [sessions, attempts, logs] = await Promise.all([
    db.collection("study_sessions").find({ userId: { $in: ids }, startedAt: { $gte: from, $lte: to } }).toArray(),
    db.collection("attempts").find({ userId: { $in: ids }, submittedAt: { $gte: from, $lte: to } }).toArray(),
    db.collection("time_logs").find({ userId: { $in: ids }, dateKey: { $gte: fromKey, $lte: toKey } }).toArray(),
  ]);

  const out = { Shivam: {}, Minakshi: {} } as Record<Person, Record<string, DayStat>>;
  const day = (p: Person, key: string) => (out[p][key] ??= emptyDay());
  const now = Date.now();

  for (const s of sessions) {
    const p = personByUser.get(String(s.userId));
    if (!p || p === "Other") continue;
    const key = dateKeyOf(new Date(s.startedAt));
    const end = s.endedAt ? new Date(s.endedAt).getTime() : now;
    const durationSec = s.endedAt ? Number(s.durationSec) || 0 : Math.max(0, Math.round((end - new Date(s.startedAt).getTime()) / 1000));
    const d = day(p, key);
    d.studySec += durationSec;
    d.sessions.push({ category: s.category, startedAt: new Date(s.startedAt).toISOString(), endedAt: s.endedAt ? new Date(s.endedAt).toISOString() : null, durationSec });
  }
  for (const a of attempts) {
    const p = personByUser.get(String(a.userId));
    if (!p || p === "Other") continue;
    const key = dateKeyOf(new Date(a.submittedAt));
    const total = Number(a.total) || 0;
    const score = Number(a.score) || 0;
    day(p, key).tests.push({
      title: String(a.title ?? "Test"),
      score,
      total,
      pct: total ? Math.round((score / total) * 100) : 0,
      timeTakenSec: Number(a.timeTakenSec) || 0,
      submittedAt: new Date(a.submittedAt).toISOString(),
    });
  }
  for (const l of logs) {
    const p = personByUser.get(String(l.userId));
    if (!p || p === "Other") continue;
    const d = day(p, l.dateKey);
    if (l.area === "test") d.testSec += Number(l.seconds) || 0;
    else d.portalSec += Number(l.seconds) || 0;
  }
  for (const p of PEOPLE) {
    for (const d of Object.values(out[p])) d.tests.sort((x, y) => x.submittedAt.localeCompare(y.submittedAt));
  }
  return out;
}
