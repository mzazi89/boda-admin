/**
 * Local development database for environments without a PostgreSQL install.
 *
 * Runs PGlite (PostgreSQL compiled to WASM) behind a TCP socket that speaks the
 * Postgres wire protocol, so the application, migrations and seeds all connect
 * through a normal DATABASE_URL. Production uses Neon - this file is dev only.
 */
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import { mkdirSync } from "node:fs";

const port = Number(process.env.PG_DEV_PORT ?? 5433);
const dataDir = process.env.PG_DEV_DATA ?? ".pgdata";

mkdirSync(dataDir, { recursive: true });

async function main() {
  const db = await PGlite.create({ dataDir });
  const server = new PGLiteSocketServer({ db, port, host: "127.0.0.1" });

  await server.start();
  console.log(`PGlite listening on postgresql://postgres:postgres@127.0.0.1:${port}/postgres`);

  const shutdown = async () => {
    await server.stop();
    await db.close();
    process.exit(0);
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
