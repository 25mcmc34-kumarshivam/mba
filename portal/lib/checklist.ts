import type { Db } from "mongodb";

export type Item = { key: string; label: string; count: number; source: "pyq" | "slot-practice" | "self-made" | "other" };
export type Topic = { topic: string; total: number; items: Item[] };
export type Subject = { subject: string; topics: Topic[] };

// Looks for "CET 2026 Slot 1" in a practice set name.
function slotFromSet(set: string): { year: string; slot: string } | null {
  const m = set.match(/CET (\d{4}) Slot (\d)/);
  return m ? { year: m[1], slot: m[2] } : null;
}

// Chapters (topics) per subject for CET, with how many questions each PYQ paper, slot-practice set and self-made set holds.
export async function loadChecklistStructure(db: Db): Promise<Subject[]> {
  const rows = await db.collection("questions").aggregate([
    { $match: { origin: { $in: ["CET PYQ", "Slot practice", "Self-made"] } } },
    { $group: { _id: { subject: "$subject", topic: "$topic", origin: "$origin", year: "$year", slot: "$slot", set: "$set" }, count: { $sum: 1 } } },
  ]).toArray();

  const subjects = new Map<string, Map<string, Map<string, Item>>>();
  for (const r of rows) {
    const { subject, topic, origin, set } = r._id as { subject: string; topic: string; origin: string; year?: number; slot?: number; set?: string };
    const s = subject || "Other";
    const t = topic || "General";
    let item: Item;
    if (origin === "CET PYQ") {
      const y = String(r._id.year ?? "");
      const sl = String(r._id.slot ?? "");
      item = { key: `PYQ ${y} Slot ${sl}`, label: `PYQ · CET ${y} Slot ${sl}`, count: 0, source: "pyq" };
    } else if (origin === "Slot practice") {
      const ys = slotFromSet(String(set ?? ""));
      item = ys
        ? { key: `PRACTICE ${ys.year} Slot ${ys.slot}`, label: `Slot practice · CET ${ys.year} Slot ${ys.slot} pattern`, count: 0, source: "slot-practice" }
        : { key: "PRACTICE other", label: "Slot practice · other sets", count: 0, source: "other" };
    } else {
      item = { key: "SELF-MADE", label: "Self-made questions", count: 0, source: "self-made" };
    }
    if (!subjects.has(s)) subjects.set(s, new Map());
    const topics = subjects.get(s)!;
    if (!topics.has(t)) topics.set(t, new Map());
    const items = topics.get(t)!;
    const existing = items.get(item.key) ?? item;
    existing.count += r.count;
    items.set(item.key, existing);
  }

  return [...subjects.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([subject, topics]) => ({
    subject,
    topics: [...topics.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([topic, items]) => {
      const list = [...items.values()].sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true }));
      return { topic, total: list.reduce((s, i) => s + i.count, 0), items: list };
    }),
  }));
}
