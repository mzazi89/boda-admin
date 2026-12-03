import { config } from "dotenv";
config({ path: process.cwd() + "/.env.local" });
import postgres from "postgres";

const sql = postgres(process.env.DATABASE_URL!, { prepare: false, max: 1 });

async function main() {
  const [before] = await sql`select count(*)::int as n from bookings`;
  console.log("bookings before", before.n);

  await sql.begin(async (tx) => {
    await tx`alter type ride_type rename to ride_type_old`;
    await tx`create type ride_type as enum ('ELECTRIC', 'NORMAL')`;
    await tx`alter table bookings alter column ride_type drop default`;
    await tx`alter table bookings alter column ride_type type ride_type using (case ride_type::text when 'ECONOMY' then 'ELECTRIC' when 'DELIVERY' then 'NORMAL' when 'COMFORT' then 'NORMAL' else 'NORMAL' end)::ride_type`;
    await tx`alter table bookings alter column ride_type set default 'ELECTRIC'`;
    await tx`drop type ride_type_old`;
  });

  const labels = await sql`select unnest(enum_range(null::ride_type))::text as value`;
  const [col] = await sql`select column_default from information_schema.columns where table_name='bookings' and column_name='ride_type'`;
  console.log("enum", labels.map((r: any) => r.value), "default", col.column_default);
  await sql.end();
}
main().catch(async (e) => { console.error(e.message); await sql.end(); process.exit(1); });
