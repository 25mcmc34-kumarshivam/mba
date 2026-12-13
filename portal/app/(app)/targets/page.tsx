// MBA CET phase-wise question targets (Phase 1 and Phase 2), from the CrossQ study plan.
// Numbers are questions unless the cell says "sets". "*" marks topics the plan lists as new.

type Row = { topic: string; p1: string; p2: string };
type Group = { title: string; rows: Row[]; note?: string };

const EASY: Group[] = [
  {
    title: "Logical Reasoning",
    rows: [
      { topic: "Number Series", p1: "100", p2: "200" },
      { topic: "Alphanumeric Series*", p1: "100", p2: "150" },
      { topic: "Alphanumeric Position*", p1: "70", p2: "100" },
      { topic: "Coding Decoding", p1: "150", p2: "200" },
      { topic: "Blood Relation", p1: "100", p2: "150" },
      { topic: "Direction Sense", p1: "100", p2: "150" },
      { topic: "Ranking & Order*", p1: "70", p2: "100" },
      { topic: "Alphabetical Order", p1: "70", p2: "100" },
      { topic: "Math Operations*", p1: "70", p2: "100" },
      { topic: "Missing Number*", p1: "50", p2: "70" },
      { topic: "Odd One Out (Words)", p1: "70", p2: "70" },
      { topic: "Analogy", p1: "50", p2: "50" },
    ],
  },
  {
    title: "Visual Reasoning",
    rows: [
      { topic: "Mirror Image", p1: "40", p2: "80" },
      { topic: "Water Image", p1: "40", p2: "80" },
      { topic: "Series", p1: "80", p2: "160" },
      { topic: "Odd One Out", p1: "80", p2: "160" },
      { topic: "Pattern Completion", p1: "80", p2: "160" },
    ],
  },
  {
    title: "English",
    rows: [
      { topic: "Vocabulary + Idioms", p1: "500", p2: "500" },
      { topic: "Grammar", p1: "250", p2: "500" },
    ],
  },
  {
    title: "Quant",
    rows: [
      { topic: "Speed Maths", p1: "200", p2: "200" },
      { topic: "Number Series", p1: "200", p2: "200" },
      { topic: "Percentage", p1: "150", p2: "150" },
      { topic: "Averages", p1: "100", p2: "100" },
    ],
  },
];

const MODERATE: Group[] = [
  {
    title: "Logical Reasoning",
    rows: [
      { topic: "Syllogism", p1: "100", p2: "200" },
      { topic: "Venn Diagrams", p1: "100", p2: "100" },
      { topic: "Linear Arrangement", p1: "50 sets", p2: "100 sets" },
      { topic: "Critical Reasoning", p1: "100", p2: "100" },
      { topic: "Clocks & Calendar", p1: "70", p2: "100" },
    ],
  },
  {
    title: "Visual Reasoning",
    rows: [
      { topic: "Problem & Answer Figure", p1: "80", p2: "160" },
      { topic: "Paper Folding", p1: "40", p2: "40" },
      { topic: "Counting of Figures", p1: "40", p2: "40" },
      { topic: "Dice Formation", p1: "30", p2: "30" },
      { topic: "Similar Shape", p1: "30", p2: "30" },
    ],
  },
  {
    title: "English",
    note: "The first topic name is partly hidden in the source screenshot.",
    rows: [
      { topic: "(name partly hidden)", p1: "100 sets", p2: "100 sets" },
      { topic: "Para Jumbles", p1: "100", p2: "200" },
      { topic: "Para Completion", p1: "100", p2: "200" },
    ],
  },
  {
    title: "Quant",
    rows: [
      { topic: "Ratio", p1: "150", p2: "150" },
      { topic: "Profit & Loss", p1: "150", p2: "150" },
      { topic: "SI & CI", p1: "100", p2: "100" },
      { topic: "Time & Work", p1: "150", p2: "150" },
      { topic: "Time Speed Distance", p1: "150", p2: "150" },
      { topic: "Mixtures & Alligations", p1: "30", p2: "40" },
      { topic: "LCM & HCF", p1: "100", p2: "100" },
      { topic: "Clocks & Calendar", p1: "70", p2: "80" },
      { topic: "Venn Diagram", p1: "50", p2: "50" },
    ],
  },
];

const DIFFICULT: Group[] = [
  {
    title: "Logical Reasoning",
    rows: [
      { topic: "Circular Arrangement", p1: "50 sets", p2: "100 sets" },
      { topic: "Input Output", p1: "50 sets", p2: "50 sets" },
      { topic: "Eligibility Test", p1: "50 sets", p2: "50 sets" },
      { topic: "Data Sufficiency", p1: "70", p2: "100" },
    ],
  },
  {
    title: "Quant",
    rows: [
      { topic: "Data Interpretation", p1: "70 sets", p2: "100 sets" },
      { topic: "P&C", p1: "80", p2: "80" },
      { topic: "Probability", p1: "80", p2: "80" },
      { topic: "Geometry (Mensuration)", p1: "80", p2: "150" },
      { topic: "Algebra", p1: "NA", p2: "50" },
      { topic: "Data Sufficiency", p1: "50", p2: "100" },
    ],
  },
];

function Table({ group }: { group: Group }) {
  return (
    <div className="rounded-xl bg-white p-4 shadow-sm">
      <h3 className="mb-2 font-semibold">{group.title}</h3>
      {group.note && <p className="mb-2 text-xs text-slate-500">{group.note}</p>}
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b text-left text-slate-500">
            <th className="py-1">Topic</th>
            <th className="py-1 text-right">Phase 1</th>
            <th className="py-1 text-right">Phase 2</th>
          </tr>
        </thead>
        <tbody>
          {group.rows.map((r) => (
            <tr key={r.topic} className="border-b border-slate-100">
              <td className="py-1">{r.topic}</td>
              <td className="py-1 text-right">{r.p1}</td>
              <td className="py-1 text-right">{r.p2}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Level({ title, groups }: { title: string; groups: Group[] }) {
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold">{title}</h2>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {groups.map((g) => (
          <Table key={g.title} group={g} />
        ))}
      </div>
    </section>
  );
}

export default function TargetsPage() {
  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold">MBA CET targets</h1>
        <p className="text-sm text-slate-600">Questions to solve per topic in each phase. * marks topics the plan lists as new (suggested targets).</p>
      </div>
      <Level title="Easy topics" groups={EASY} />
      <Level title="Moderate topics" groups={MODERATE} />
      <Level title="Difficult topics" groups={DIFFICULT} />
    </div>
  );
}
