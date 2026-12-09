import { MongoClient, type Db } from "mongodb";

// Na Vercel (serverless) reaproveitamos a conexão entre invocações.
const globalForMongo = globalThis as unknown as { _mongoClientPromise?: Promise<MongoClient> };

export async function getDb(): Promise<Db> {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("Defina a variável de ambiente MONGODB_URI.");
  if (!globalForMongo._mongoClientPromise) {
    // maxPoolSize baixo: o cluster M0 tem limite de conexões.
    globalForMongo._mongoClientPromise = new MongoClient(uri, { maxPoolSize: 5 }).connect();
  }
  const client = await globalForMongo._mongoClientPromise;
  return client.db(process.env.MONGODB_DB || "amigo-secreto");
}
