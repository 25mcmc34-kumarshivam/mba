// Creates or resets a login for your sister (sign-up is disabled on purpose).
// Run: npm run create-user -- <username> <password>
// Tip: the password is visible in shell history, so you can clear it afterwards.
import { config } from "dotenv";
config({ path: ".env.local" });
import bcrypt from "bcryptjs";
import { MongoClient } from "mongodb";

async function main() {
  const [rawUsername, password] = process.argv.slice(2);
  if (!rawUsername || !password || password.length < 8) {
    console.error("Usage: npm run create-user -- <username> <password (8+ characters)>");
    process.exit(1);
  }
  const username = rawUsername.trim().toLowerCase();

  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is not set (put it in .env.local)");

  const client = await new MongoClient(uri).connect();
  try {
    const users = client.db(process.env.MONGODB_DB || "mba_prep").collection("users");
    await users.createIndex({ username: 1 }, { unique: true });
    await users.updateOne(
      { username },
      {
        $set: { passwordHash: await bcrypt.hash(password, 12), updatedAt: new Date() },
        $setOnInsert: { username, createdAt: new Date() },
      },
      { upsert: true },
    );
    console.log(`User "${username}" saved. They can now sign in.`);
  } finally {
    await client.close();
  }
}

main().catch((err) => {
  console.error(err.message ?? err);
  process.exit(1);
});
