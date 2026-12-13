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
  { section: "Quantitative Aptitude", questions: 20, topics: ["Arithmetic: percentages, profit and loss, partnerships, time and work, time speed and distance, SI and CI, averages, alligations and mixtures, ratio and proportion", "Algebra: AP/GP, quadratic equations, logarithms, linear equations, inequalities, surds and indices, integral solutions, functions", "Modern maths: permutations and combinations, probability, set theory, trigonometry, statistics", "Geometry: lines and angles, triangles, circles, quadrilaterals, mensuration, coordinate geometry", "Number theory: divisibility rules, factors and multiples, LCM and HCF, remainders, unit and last two digits, base systems", "DI and DS: line charts, bar graphs, pie charts, tables, mixed combinations"] },
  { section: "Logical Reasoning", questions: 20, topics: ["Puzzles, blood relations, coding-decoding, analogy, figure-based reasoning, calendars, clocks, direction sense", "Verbal reasoning, input-output, arrangements, alphanumeric series", "Critical reasoning, statement assumptions, strong and weak arguments, course of action", "Number series, logical thinking problems, mathematical LR problems", "Syllogism, visual and abstract reasoning, statement conclusion, Venn diagram"] },
  { section: "Verbal Ability and Reading Comprehension", questions: 20, topics: ["Reading comprehension, synonyms and antonyms, one-word substitution, homonyms, idioms and phrases", "Fillers, error spotting, sentence correction, para jumbles, analogy", "Subject-verb agreement, parallelism and modifiers, figures of speech, foreign words, modal verbs, spelling errors, collective nouns, tenses, proverbs"] },
  { section: "General Awareness", questions: 20, topics: ["Static GK: national parks, dams and hill stations, wildlife sanctuaries, Indian polity, currency and capitals, rivers and cities, banks and headquarters, general science", "Festivals and states, paintings and painters, awards and honours, rankings, UNESCO World Heritage Sites, history basics (battles and events), headquarters of important organisations, vitamins and minerals", "Current affairs (last 6 months)"] },
  { section: "Innovation and Entrepreneurship", questions: 20, topics: ["Marketing basics: 7 Ps of marketing, product life cycle", "Micro and macro economics: demand and supply, GDP, types of economy, inflation", "Business finance: financial statements and related terms", "Personal finance: stocks and bonds, mutual funds, PPF", "Taxes and GST, CRR, SLR, bank rate, repo rate", "Startups and related terms; entrepreneurship and enterprise (MSME origin and basic terms)", "Innovation management; business cycle and business models; types of companies (public and private limited, proprietorship)"] },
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
