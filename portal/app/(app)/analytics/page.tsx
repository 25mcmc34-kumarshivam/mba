import { Suspense } from "react";
import { getDb } from "@/lib/db";
import { currentExam, examFilter } from "@/lib/exam";

// Sections of the CET paper, mapped from the subject names used in the question bank.
const SECTION_OF: Record<string, string> = {
  "Logical Reasoning": "Logical Reasoning",
  "DI and Quant": "Quant & DI",
  VARC: "VARC",
  "Verbal Ability": "VARC",
  "Abstract Reasoning": "Abstract Reasoning",
};
const SECTIONS = ["Logical Reasoning", "Quant & DI", "VARC", "Abstract Reasoning"] as const;

// Questions per section in one full CET paper (the official blueprint).
const BLUEPRINT: Record<string, number> = {
  "Logical Reasoning": 75,
  "Quant & DI": 50,
  VARC: 50,
  "Abstract Reasoning": 25,
};

const COLOR: Record<string, { bar: string; hex: string; text: string }> = {
  "Logical Reasoning": { bar: "bg-blue-500", hex: "#3b82f6", text: "text-blue-700" },
  "Quant & DI": { bar: "bg-emerald-500", hex: "#10b981", text: "text-emerald-700" },
  VARC: { bar: "bg-amber-500", hex: "#f59e0b", text: "text-amber-700" },
  "Abstract Reasoning": { bar: "bg-violet-500", hex: "#8b5cf6", text: "text-violet-700" },
};

const MEANING: Record<string, string> = {
  "Logical Reasoning": "Puzzles, blood relations, coding, series and syllogisms. The largest section, so it carries the most marks.",
  "Quant & DI": "Arithmetic, algebra, mensuration and data interpretation (tables and graphs).",
  VARC: "Reading comprehension, vocabulary, grammar and sentence skills.",
  "Abstract Reasoning": "Figure-based questions: patterns, rotation, mirror images, counting and odd figures.",
};

type SlotRow = { _id: { year?: number; slot?: number; subject: string }; n: number };
type TopicRow = { _id: { subject: string; topic: string }; n: number; easy: number; moderate: number; difficult: number };

function pct(part: number, whole: number) {
  return whole ? Math.round((part / whole) * 1000) / 10 : 0;
}

async function AnalyticsBody() {
  const exam = await currentExam();
  if (exam === "CMAT") {
    return (
      <div className="space-y-3">
        <h1 className="text-2xl font-semibold">Analytics</h1>
        <p className="text-slate-600">CMAT analytics are not built yet. Switch to CET to see the CET paper analysis.</p>
      </div>
    );
  }

  const db = await getDb();
  const base = { origin: "CET PYQ", subject: { $in: Object.keys(SECTION_OF) }, year: { $ne: null }, ...examFilter("CET") };
  const slotRows = (await db.collection("questions").aggregate([
    { $match: base },
    { $group: { _id: { year: "$year", slot: "$slot", subject: "$subject" }, n: { $sum: 1 } } },
  ]).toArray()) as unknown as SlotRow[];
  const topicRows = (await db.collection("questions").aggregate([
    { $match: base },
    {
      $group: {
        _id: { subject: "$subject", topic: "$topic" },
        n: { $sum: 1 },
        easy: { $sum: { $cond: [{ $eq: ["$difficulty", "easy"] }, 1, 0] } },
        moderate: { $sum: { $cond: [{ $eq: ["$difficulty", "moderate"] }, 1, 0] } },
        difficult: { $sum: { $cond: [{ $eq: ["$difficulty", "difficult"] }, 1, 0] } },
      },
    },
    { $sort: { n: -1 } },
  ]).toArray()) as unknown as TopicRow[];

  // Totals per section across every year.
  const sectionTotal: Record<string, number> = Object.fromEntries(SECTIONS.map((s) => [s, 0]));
  for (const r of slotRows) sectionTotal[SECTION_OF[r._id.subject]] += r.n;
  const grandTotal = Object.values(sectionTotal).reduce((a, b) => a + b, 0);

  // One row per year and slot, with counts per section and a blueprint check.
  const grid = new Map<string, { year: number; slot: number; counts: Record<string, number> }>();
  for (const r of slotRows) {
    if (r._id.year == null || r._id.slot == null) continue;
    const key = `${r._id.year}-${r._id.slot}`;
    if (!grid.has(key)) {
      grid.set(key, { year: r._id.year, slot: r._id.slot, counts: Object.fromEntries(SECTIONS.map((s) => [s, 0])) });
    }
    grid.get(key)!.counts[SECTION_OF[r._id.subject]] += r.n;
  }
  const slots = [...grid.values()].sort((a, b) => a.year - b.year || a.slot - b.slot);
  const flags: string[] = [];
  for (const s of slots) {
    const total = Object.values(s.counts).reduce((a, b) => a + b, 0);
    // Too many: the bank does not say which are extra (coaching additions or duplicates), so only the count is shown.
    // Too few: those questions are missing from the bank.
    const bad = SECTIONS.filter((sec) => s.counts[sec] !== BLUEPRINT[sec]).map((sec) => {
      const diff = s.counts[sec] - BLUEPRINT[sec];
      return diff > 0
        ? `${sec}: ${diff} more than the paper has (which ones are extra is not known)`
        : `${sec}: ${-diff} missing`;
    });
    if (bad.length) flags.push(`${s.year} Slot ${s.slot}: ${bad.join("; ")}; total ${total} of 200.`);
  }

  // Topics and difficulty per section.
  const topicsBySection: Record<string, TopicRow[]> = Object.fromEntries(SECTIONS.map((s) => [s, []]));
  for (const t of topicRows) topicsBySection[SECTION_OF[t._id.subject]].push(t);
  const diffBySection = Object.fromEntries(
    SECTIONS.map((s) => {
      const list = topicsBySection[s];
      return [s, {
        easy: list.reduce((a, t) => a + t.easy, 0),
        moderate: list.reduce((a, t) => a + t.moderate, 0),
        difficult: list.reduce((a, t) => a + t.difficult, 0),
      }];
    }),
  );

  // Donut: share of the paper per section, across all years.
  const R = 40;
  const C = 2 * Math.PI * R;
  const lengths = SECTIONS.map((s) => (pct(sectionTotal[s], grandTotal) / 100) * C);
  const donut = SECTIONS.map((s, i) => ({
    s,
    len: lengths[i],
    start: lengths.slice(0, i).reduce((a, b) => a + b, 0),
  }));

  return (
    <div className="space-y-10">
      <header className="space-y-2">
        <h1 className="text-2xl font-semibold">Analytics: CET previous-year papers</h1>
        <p className="text-slate-600">
          What the CET papers in the bank look like: how many questions each section has, which topics carry the most questions,
          and how difficulty is spread. Every number here is counted from the stored question rows, so it changes when the bank changes.
        </p>
      </header>

      <section className="grid gap-4 sm:grid-cols-4">
        <Card label="PYQ questions in bank" value={grandTotal} note="CET papers only" />
        <Card label="Slots in bank" value={slots.length} note={slots.length ? `${slots[0].year}–${slots[slots.length - 1].year}` : "none yet"} />
        <Card label="Topics" value={topicRows.length} note="distinct subject and topic pairs" />
        <Card label="Slots that differ from the blueprint" value={flags.length} note="see the data checks below" />
      </section>

      <section className="rounded-lg border border-slate-200 bg-white p-5">
        <h2 className="text-lg font-semibold">How the paper is divided</h2>
        <p className="mt-1 text-sm text-slate-600">
          Share of all PYQ questions by section. A full CET paper has 200 questions: Logical Reasoning 75, Quant and DI 50,
          VARC 50 and Abstract Reasoning 25. The paper is 200 marks, 150 minutes, five options per question, +1 per correct
          answer and no negative marking. There is no time limit per section.
        </p>
        <p className="mt-2 text-xs text-slate-500">
          Sources differ on the exact split. Coaching sites list Logical Reasoning at 70 to 85 in some sessions, and a session
          may have 50 instead of 75. Check the official CET Cell notice for each year.
        </p>
        <div className="mt-5 flex flex-col items-center gap-6 md:flex-row md:items-center">
          <svg viewBox="0 0 100 100" className="h-48 w-48 shrink-0">
            <circle cx="50" cy="50" r={R} fill="none" stroke="#e2e8f0" strokeWidth="14" />
            {donut.map((d) => (
              <circle
                key={d.s}
                cx="50"
                cy="50"
                r={R}
                fill="none"
                stroke={COLOR[d.s].hex}
                strokeWidth="14"
                strokeDasharray={`${d.len} ${C - d.len}`}
                strokeDashoffset={-d.start}
                transform="rotate(-90 50 50)"
              />
            ))}
            <text x="50" y="48" textAnchor="middle" className="fill-slate-800" fontSize="10" fontWeight="600">{grandTotal}</text>
            <text x="50" y="60" textAnchor="middle" className="fill-slate-500" fontSize="6">questions</text>
          </svg>
          <ul className="w-full space-y-3">
            {SECTIONS.map((s) => (
              <li key={s} className="flex items-start gap-3">
                <span className={`mt-1 h-3 w-3 shrink-0 rounded-full ${COLOR[s].bar}`} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="font-medium">{s}</span>
                    <span className="text-sm text-slate-600">
                      {sectionTotal[s]} questions, {pct(sectionTotal[s], grandTotal)}%
                    </span>
                  </div>
                  <p className="text-sm text-slate-500">{MEANING[s]}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="rounded-lg border border-slate-200 bg-white p-5">
        <h2 className="text-lg font-semibold">Each year and slot</h2>
        <p className="mt-1 text-sm text-slate-600">
          Question counts per section for every slot in the bank. A full paper is 200 questions; a bar that is short or missing a
          section means the slot is incomplete in the bank, not that the paper was.
        </p>
        <div className="mt-4 space-y-3">
          {slots.map((s) => {
            const total = Object.values(s.counts).reduce((a, b) => a + b, 0);
            return (
              <div key={`${s.year}-${s.slot}`} className="grid items-center gap-3 md:grid-cols-[9rem_1fr_4rem]">
                <div className="text-sm font-medium">{s.year} · Slot {s.slot}</div>
                <div className="flex h-6 w-full overflow-hidden rounded bg-slate-100">
                  {SECTIONS.map((sec) => (
                    <div
                      key={sec}
                      className={COLOR[sec].bar}
                      style={{ width: `${pct(s.counts[sec], 200)}%` }}
                      title={`${sec}: ${s.counts[sec]}`}
                    />
                  ))}
                </div>
                <div className="text-right text-sm text-slate-600">{total}</div>
              </div>
            );
          })}
        </div>
        <Legend />
      </section>

      <section className="space-y-6">
        <div>
          <h2 className="text-lg font-semibold">Topic weightage in each section</h2>
          <p className="mt-1 text-sm text-slate-600">
            Each bar is the share of that section&apos;s questions that come from one topic, across all years in the bank.
            Colours in the bar show the easy, moderate and difficult mix of that topic.
          </p>
        </div>
        {SECTIONS.map((sec) => {
          const list = topicsBySection[sec];
          const sectionN = sectionTotal[sec];
          const max = Math.max(1, ...list.map((t) => t.n));
          return (
            <div key={sec} className="rounded-lg border border-slate-200 bg-white p-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className={`text-base font-semibold ${COLOR[sec].text}`}>{sec}</h3>
                <span className="text-sm text-slate-600">
                  {sectionN} questions · {list.length} topics · easy {diffBySection[sec].easy}, moderate {diffBySection[sec].moderate}, difficult {diffBySection[sec].difficult}
                </span>
              </div>
              <ul className="mt-4 space-y-2">
                {list.slice(0, 30).map((t) => (
                  <li key={`${t._id.subject}-${t._id.topic}`} className="grid items-center gap-3 md:grid-cols-[14rem_1fr_9rem]">
                    <span className="truncate text-sm" title={t._id.topic}>{t._id.topic}</span>
                    <div className="flex h-4 overflow-hidden rounded bg-slate-100" style={{ width: `${(t.n / max) * 100}%`, minWidth: "1rem" }}>
                      <div className="bg-emerald-400" style={{ width: `${pct(t.easy, t.n)}%` }} title={`easy ${t.easy}`} />
                      <div className="bg-amber-400" style={{ width: `${pct(t.moderate, t.n)}%` }} title={`moderate ${t.moderate}`} />
                      <div className="bg-rose-400" style={{ width: `${pct(t.difficult, t.n)}%` }} title={`difficult ${t.difficult}`} />
                    </div>
                    <span className="text-right text-sm text-slate-600">
                      {t.n} · {pct(t.n, sectionN)}%
                    </span>
                  </li>
                ))}
              </ul>
              {list.length > 30 && (
                <p className="mt-3 text-xs text-slate-500">Showing the 30 largest topics. {list.length - 30} smaller topics are not shown.</p>
              )}
            </div>
          );
        })}
        <div className="flex flex-wrap gap-4 text-xs text-slate-600">
          <span><span className="mr-1 inline-block h-3 w-3 rounded bg-emerald-400" />easy</span>
          <span><span className="mr-1 inline-block h-3 w-3 rounded bg-amber-400" />moderate</span>
          <span><span className="mr-1 inline-block h-3 w-3 rounded bg-rose-400" />difficult</span>
        </div>
      </section>

      <section className="rounded-lg border border-slate-200 bg-white p-5">
        <h2 className="text-lg font-semibold">Difficulty by section</h2>
        <p className="mt-1 text-sm text-slate-600">
          How the questions in each section split across difficulty levels. Quant &amp; DI has no difficult-tagged rows in the bank,
          so its difficult share is zero, not measured.
        </p>
        <div className="mt-4 space-y-3">
          {SECTIONS.map((sec) => {
            const d = diffBySection[sec];
            const t = d.easy + d.moderate + d.difficult;
            return (
              <div key={sec} className="grid items-center gap-3 md:grid-cols-[12rem_1fr]">
                <span className="text-sm font-medium">{sec}</span>
                <div className="flex h-5 overflow-hidden rounded bg-slate-100">
                  <div className="bg-emerald-400" style={{ width: `${pct(d.easy, t)}%` }} title={`easy ${d.easy}`} />
                  <div className="bg-amber-400" style={{ width: `${pct(d.moderate, t)}%` }} title={`moderate ${d.moderate}`} />
                  <div className="bg-rose-400" style={{ width: `${pct(d.difficult, t)}%` }} title={`difficult ${d.difficult}`} />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="rounded-lg border border-amber-200 bg-amber-50 p-5">
        <h2 className="text-lg font-semibold text-amber-900">Data checks</h2>
        <p className="mt-1 text-sm text-amber-900/80">
          Slots whose section counts do not match the full-paper blueprint. These are gaps or duplicates in the bank, to fix before
          relying on that slot.
        </p>
        {flags.length === 0 ? (
          <p className="mt-3 text-sm text-amber-900">Every slot matches the blueprint.</p>
        ) : (
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-amber-900">
            {flags.map((f) => (
              <li key={f}>{f}</li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function Card({ label, value, note }: { label: string; value: number; note: string }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4">
      <div className="text-xs uppercase tracking-wide text-slate-500">{label}</div>
      <div className="mt-1 text-2xl font-semibold">{value}</div>
      <div className="mt-1 text-xs text-slate-500">{note}</div>
    </div>
  );
}

function Legend() {
  return (
    <div className="mt-4 flex flex-wrap gap-4 text-xs text-slate-600">
      {SECTIONS.map((s) => (
        <span key={s}><span className={`mr-1 inline-block h-3 w-3 rounded ${COLOR[s].bar}`} />{s}</span>
      ))}
    </div>
  );
}

export default function AnalyticsPage() {
  return (
    <Suspense fallback={<p className="text-slate-500">Loading analytics...</p>}>
      <AnalyticsBody />
    </Suspense>
  );
}
