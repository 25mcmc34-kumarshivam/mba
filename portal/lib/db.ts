import { MongoClient, type Db } from "mongodb";

// Cache the client on globalThis so Next.js dev hot-reload does not open new connections.
const globalForMongo = globalThis as unknown as { _mongoClient?: Promise<MongoClient> };

export async function getDb(): Promise<Db> {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is not set. Add it to .env.local (locally) or Vercel env vars.");
  if (!globalForMongo._mongoClient) {
    globalForMongo._mongoClient = new MongoClient(uri).connect();
  }
  const client = await globalForMongo._mongoClient;
  return client.db(process.env.MONGODB_DB || "mba_prep");
}
