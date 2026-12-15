// Loads every JSON file in data/questions into MongoDB.
// Run: npm run import:questions
// Re-running is safe: questions are upserted by their "id".
import { config } from "dotenv";
config({ path: ".env.local" });
import fs from "node:fs";
import path from "node:path";
import { MongoClient } from "mongodb";

const DIFFICULTIES = ["easy", "moderate", "difficult"];

type RawQuestion = {
  id: string;
  topic: string;
  subtopic?: string;
  difficulty: string;
  question: string;
  options: string[];
  answer: number;
  solution: string;
  tricks?: string;
  source?: string;
};

function validate(q: RawQuestion, where: string) {
  const problems: string[] = [];
  if (!q.id) problems.push("missing id");
  if (!q.topic) problems.push("missing topic");
  if (!DIFFICULTIES.includes(q.difficulty)) problems.push(`difficulty must be ${DIFFICULTIES.join("/")}`);
  if (!q.question) problems.push("missing question");
  if (!Array.isArray(q.options) || q.options.length < 2 || q.options.length > 5) problems.push("options must have 2 to 5 items");
  if (typeof q.answer !== "number" || !Array.isArray(q.options) || q.answer < 0 || q.answer >= q.options.length) problems.push("answer must be the index (0-based) of the correct option");
  if (!q.solution) problems.push("missing solution");
  if (problems.length) throw new Error(`${where}: ${problems.join("; ")}`);
}

async function main() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is not set (put it in .env.local)");

  const dir = path.join(process.cwd(), "data", "questions");
  const files = fs.readdirSync(dir).filter((f) => f.endsWith(".json"));

  const questions: (RawQuestion & { sourceFile: string })[] = [];
  const seen = new Set<string>();
  for (const file of files) {
    const items: RawQuestion[] = JSON.parse(fs.readFileSync(path.join(dir, file), "utf8"));
    items.forEach((q, i) => {
      validate(q, `${file} item ${i + 1}`);
      if (seen.has(q.id)) throw new Error(`Duplicate question id "${q.id}" (${file})`);
      seen.add(q.id);
      questions.push({ ...q, sourceFile: file });
    });
  }

  const client = await new MongoClient(uri).connect();
  try {
    const db = client.db(process.env.MONGODB_DB || "mba_prep");
    const col = db.collection("questions");
    await col.createIndex({ id: 1 }, { unique: true });
    await col.createIndex({ topic: 1, difficulty: 1 });

    // slotTypes is derived from the data files, so clear it first: a row that is no longer tagged must not keep its old tag.
    await col.updateMany({ slotTypes: { $exists: true } }, { $unset: { slotTypes: "" } });

    const result = await col.bulkWrite(
      questions.map((q) => ({
        updateOne: {
          filter: { id: q.id },
          update: { $set: { ...q, updatedAt: new Date() } },
          upsert: true,
        },
      })),
    );
    const keep = questions.map((q) => q.id);
    const removed = await col.deleteMany({ id: { $nin: keep } });
    console.log(`Removed ${removed.deletedCount} question(s) no longer in data/questions.`);
    console.log(`Imported ${questions.length} questions from ${files.length} file(s). Upserted: ${result.upsertedCount}, modified: ${result.modifiedCount}.`);
  } finally {
    await client.close();
  }
}

main().catch((err) => {
  console.error(err.message ?? err);
  process.exit(1);
});
