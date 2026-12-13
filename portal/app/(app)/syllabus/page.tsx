"use client";

import { useEffect, useState } from "react";

// Syllabus outline per exam, from public coaching-site guides. Check the official brochure before relying on it.
const CET = [
  { section: "Logical Reasoning", questions: 75, topics: ["Syllogisms", "Venn diagrams", "Seating and arrangement", "Blood relations", "Direction sense", "Coding-decoding", "Series", "Clocks and calendars", "Ranking and order"] },
  { section: "Abstract Reasoning", questions: 25, topics: ["Figure patterns", "Counting figures", "Mirror and water images", "Paper folding", "Dice", "Odd figure out", "Figure analogy"] },
  { section: "Quantitative Aptitude", questions: 50, topics: ["Percentage", "Ratio and proportion", "Profit and loss", "Time, speed and distance", "Time and work", "Averages", "Geometry and mensuration", "Number system", "Data interpretation"] },
  { section: "Verbal Ability and Reading Comprehension", questions: 50, topics: ["Grammar", "Vocabulary and synonyms", "Sentence completion", "Para jumbles", "Idioms", "Reading comprehension"] },
];
const CMAT = [
  { section: "Quantitative Techniques and Data Interpretation", questions: 20, topics: ["Probability", "Profit and loss", "Work and time", "Time, speed and distance", "Partnership", "Algebra", "Data interpretation"] },
  { section: "Logical Reasoning", questions: 20, topics: ["Series", "Diagrammatic reasoning", "Cause and effect", "Statements and assumptions", "Coding-decoding", "Direction and distance", "Non-verbal reasoning"] },
  { section: "Language Comprehension", questions: 20, topics: ["Grammar (articles, non-finite forms)", "Jumbled paragraphs", "Sentence improvement", "Idioms and phrases", "Paragraph completion"] },
  { section: "General Awareness", questions: 20, topics: ["Business and economy", "Current affairs", "Sports", "Personalities", "Science", "Politics and world affairs", "Literature", "Trade awareness"] },
  { section: "Innovation and Entrepreneurship", questions: 20, topics: ["Innovation basics", "Entrepreneurship concepts", "Start-up ecosystem", "Business models", "Funding", "Growth strategy"] },
];

export default function SyllabusPage() {
  const [exam, setExam] = useState<string | null>(null);
  useEffect(() => {
    setExam(localStorage.getItem("exam"));
    fetch("/api/exam").then((r) => (r.ok ? r.json() : null)).then((d) => setExam(d?.exam ?? null));
  }, []);

  const show = exam === "CMAT" ? [{ name: "CMAT", data: CMAT }] : exam === "CET" ? [{ name: "MBA CET", data: CET }] : [{ name: "MBA CET", data: CET }, { name: "CMAT", data: CMAT }];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold">Syllabus</h1>
        <p className="text-sm text-slate-600">Outline from public coaching guides. Confirm against the official brochure.</p>
      </div>
      {show.map((ex) => (
        <section key={ex.name} className="space-y-3">
          <h2 className="text-lg font-semibold">{ex.name}</h2>
          <div className="grid gap-4 md:grid-cols-2">
            {ex.data.map((s) => (
              <div key={s.section} className="rounded-xl bg-white p-4 shadow-sm">
                <h3 className="font-semibold">{s.section} <span className="text-sm font-normal text-slate-500">({s.questions} questions)</span></h3>
                <ul className="mt-2 list-disc pl-5 text-sm text-slate-700">
                  {s.topics.map((t) => <li key={t}>{t}</li>)}
                </ul>
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
