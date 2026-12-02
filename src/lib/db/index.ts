import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

export type Database = PostgresJsDatabase<typeof schema> & {
  $client: ReturnType<typeof postgres>;
};

const globalForDb = globalThis as unknown as {
  __bodaSql?: ReturnType<typeof postgres>;
  __bodaDb?: Database;
};

function connectionString(): string {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error(
      "DATABASE_URL is not configured. Copy .env.example to .env.local and add your Neon connection string.",
    );
  }
  return url;
}

function createClient() {
  const url = connectionString();
  const isNeon = /neon\.tech|neon\.build/.test(url);
  return postgres(url, {
    max: Number(process.env.DATABASE_POOL_MAX ?? 8),
    idle_timeout: 20,
    connect_timeout: 15,
    // Neon's pooled endpoint (PgBouncer) does not support prepared statements.
    prepare: false,
    ssl: isNeon || process.env.DATABASE_SSL === "true" ? "require" : undefined,
    onnotice: () => {},
  });
}

export function getDb(): Database {
  if (!globalForDb.__bodaDb) {
    const client = globalForDb.__bodaSql ?? createClient();
    globalForDb.__bodaSql = client;
    globalForDb.__bodaDb = drizzle(client, { schema }) as Database;
  }
  return globalForDb.__bodaDb;
}

/**
 * Lazily initialised Drizzle client.
 *
 * A proxy keeps `next build` from requiring DATABASE_URL during static analysis,
 * while call sites can still use the familiar `db.select()` ergonomics.
 */
export const db = new Proxy({} as Database, {
  get(_target, prop, receiver) {
    const real = getDb();
    const value = Reflect.get(real as object, prop, receiver);
    return typeof value === "function" ? value.bind(real) : value;
  },
  has(_target, prop) {
    return prop in getDb();
  },
}) as Database;

export { schema };
export * from "./schema";
