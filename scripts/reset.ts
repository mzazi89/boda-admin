import { config } from "dotenv";
import postgres from "postgres";

config({ path: ".env.local" });
config({ path: ".env" });

/** Drops every table in the public schema. Development only. */
async function main() {
  if (process.env.NODE_ENV === "production") {
    console.error("Refusing to reset a production database.");
    process.exit(1);
  }

  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error("DATABASE_URL is missing.");
    process.exit(1);
  }

  const client = postgres(url, { max: 1, prepare: false, ssl: /neon\.tech/.test(url) ? "require" : undefined });

  await client.unsafe(`
    drop schema if exists public cascade;
    create schema public;
    grant all on schema public to public;
  `);

  console.log("✓ Database schema reset. Run `npm run db:migrate && npm run db:seed`.");
  await client.end();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
