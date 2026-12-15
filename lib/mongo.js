import { MongoClient, ObjectId } from "mongodb";
import { attachDatabasePool } from "@vercel/functions";

let clientPromise = globalThis._mongoClientPromise;

export async function db() {
  if (!process.env.MONGODB_URI) throw new Error("MONGODB_URI is not set");
  if (!clientPromise) {
    // Free Atlas allows 500 connections in total and every Vercel instance
    // has its own pool, so keep pools small and close idle connections fast.
    const client = new MongoClient(process.env.MONGODB_URI, {
      maxPoolSize: 5,
      minPoolSize: 0,
      maxIdleTimeMS: 10000,
      appName: "storix",
    });
    // lets Vercel close idle connections before an instance is suspended
    attachDatabasePool(client);
    clientPromise = client.connect();
    globalThis._mongoClientPromise = clientPromise;
  }
  const client = await clientPromise;
  return client.db(process.env.MONGODB_DB || "cmddrop");
}

// Each workspace keeps a change counter per area (commands/files/secrets).
// Open pages poll these counters and reload only the list that changed.
export async function bump(d, workspaceId, area) {
  if (!workspaceId) return;
  await d.collection("workspaces").updateOne({ _id: workspaceId }, { $inc: { [`rev.${area}`]: 1 } });
}

export function oid(id) {
  try { return new ObjectId(id); } catch { return null; }
}

export function clean(doc) {
  const { _id, ...rest } = doc;
  return { id: _id.toString(), ...rest };
}
