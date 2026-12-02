import { config } from "dotenv";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";

config({ path: ".env.local" });
config({ path: ".env" });

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error(
      "DATABASE_URL is missing. Copy .env.example to .env.local and add your Neon connection string.",
    );
    process.exit(1);
  }

  console.log("→ Applying migrations from ./drizzle …");
  const client = postgres(url, { max: 1, prepare: false, ssl: /neon\.tech/.test(url) ? "require" : undefined });
  const database = drizzle(client);

  const started = Date.now();
  await migrate(database, { migrationsFolder: "./drizzle" });
  await client.end();

  console.log(`✓ Migrations applied in ${Date.now() - started}ms`);
}

main().catch((error) => {
  console.error("✗ Migration failed:", error);
  process.exit(1);
});
