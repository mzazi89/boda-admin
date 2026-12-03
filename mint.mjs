import { SignJWT } from "jose";
import { readFileSync } from "node:fs";
const secretValue = readFileSync(".env.local", "utf8").match(/AUTH_SECRET=(.+)/)[1].trim();
const token = await new SignJWT({ role: "SUPER_ADMIN" })
  .setProtectedHeader({ alg: "HS256", typ: "JWT" })
  .setSubject(process.argv[2]).setIssuer("boda-hailing").setIssuedAt()
  .setExpirationTime(Math.floor(Date.now() / 1000) + 900)
  .sign(new TextEncoder().encode(secretValue));
console.log(token);
