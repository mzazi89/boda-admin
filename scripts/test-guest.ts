import { config } from "dotenv";
config({ path: ".env.local" });
import postgres from "postgres";
import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";

const sql = postgres(process.env.DATABASE_URL!, { prepare: false, max: 1 });
const PHONE = "0799777667";

async function main() {
  const required = await sql`
    select table_name, column_name from information_schema.columns
    where table_schema='public' and table_name in ('users','customer_profiles')
      and is_nullable='NO' and column_default is null
    order by table_name, column_name`;
  console.log("required columns:", required.map((r: any) => `${r.table_name}.${r.column_name}`).join(", "));

  const hash = await bcrypt.hash(randomBytes(24).toString("hex"), 12);
  const [user] = await sql`
    insert into users (role, full_name, phone, password_hash, status)
    values ('CUSTOMER', 'Guest Test', ${PHONE}, ${hash}, 'ACTIVE')
    returning id, role, phone`;
  await sql`insert into customer_profiles (user_id) values (${user.id})`;
  const [profile] = await sql`select user_id from customer_profiles where user_id = ${user.id}`;
  console.log("created user+profile", user.id, profile.user_id === user.id);

  await sql`delete from customer_profiles where user_id = ${user.id}`;
  await sql`delete from users where id = ${user.id}`;
  console.log("cleaned");
  await sql.end();
}
main().catch(async (e) => { console.error(e.message); await sql.end(); process.exit(1); });
