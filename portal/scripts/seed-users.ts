// Creates or updates the two accounts from .env.local (admin = you, student = her).
// Run: npm run seed:users
// Re-running resets the passwords to whatever is in .env.local.
import { config } from "dotenv";
config({ path: ".env.local" });
import bcrypt from "bcryptjs";
import { MongoClient } from "mongodb";

type Entry = { name: string; email?: string; mobile?: string; password: string; role: "admin" | "student" };

function normalizeMobile(raw: string) {
  const digits = raw.replace(/\D/g, "");
  return digits.length > 10 ? digits.slice(-10) : digits;
}

function entries(): Entry[] {
  const list: Entry[] = [];
  if (process.env.ADMIN_PASSWORD) {
    list.push({
      name: process.env.ADMIN_NAME || "Admin",
      email: process.env.ADMIN_EMAIL?.trim().toLowerCase() || undefined,
      mobile: process.env.ADMIN_MOBILE ? normalizeMobile(process.env.ADMIN_MOBILE) : undefined,
      password: process.env.ADMIN_PASSWORD,
      role: "admin",
    });
  }
  if (process.env.STUDENT_PASSWORD) {
    list.push({
      name: process.env.STUDENT_NAME || "Student",
      email: process.env.STUDENT_EMAIL?.trim().toLowerCase() || undefined,
      mobile: process.env.STUDENT_MOBILE ? normalizeMobile(process.env.STUDENT_MOBILE) : undefined,
      password: process.env.STUDENT_PASSWORD,
      role: "student",
    });
  }
  // Shivam also plays as a student: a second login with his own number.
  if (process.env.STUDENT2_PASSWORD && process.env.STUDENT2_MOBILE) {
    list.push({
      name: process.env.STUDENT2_NAME || "Shivam",
      mobile: normalizeMobile(process.env.STUDENT2_MOBILE),
      password: process.env.STUDENT2_PASSWORD,
      role: "student",
    });
  }
  return list;
}

async function main() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is not set (put it in .env.local)");
  const list = entries();
  if (list.length === 0) throw new Error("Set ADMIN_PASSWORD and/or STUDENT_PASSWORD in .env.local");

  const client = await new MongoClient(uri).connect();
  try {
    const users = client.db(process.env.MONGODB_DB || "mba_prep").collection("users");
    await users.createIndex({ email: 1 }, { unique: true, sparse: true });
    await users.createIndex({ mobile: 1 }, { unique: true, sparse: true });

    for (const e of list) {
      const or = [...(e.email ? [{ email: e.email }] : []), ...(e.mobile ? [{ mobile: e.mobile }] : [])];
      // Missing email/mobile are unset, not stored as null (unique indexes allow only one null).
      const set: Record<string, unknown> = {
        name: e.name,
        role: e.role,
        passwordHash: await bcrypt.hash(e.password, 10),
        updatedAt: new Date(),
      };
      const unset: Record<string, ""> = {};
      if (e.email) set.email = e.email; else unset.email = "";
      if (e.mobile) set.mobile = e.mobile; else unset.mobile = "";
      await users.updateOne(
        { $or: or },
        {
          $set: set,
          ...(Object.keys(unset).length ? { $unset: unset } : {}),
          $setOnInsert: { createdAt: new Date() },
        },
        { upsert: true },
      );
      console.log(`Saved ${e.role}: ${e.name} (${e.email ?? e.mobile})`);
    }
  } finally {
    await client.close();
  }
}

main().catch((err) => {
  console.error(err.message ?? err);
  process.exit(1);
});
