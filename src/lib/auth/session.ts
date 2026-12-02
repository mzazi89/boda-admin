import "server-only";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { eq } from "drizzle-orm";
import { SignJWT, jwtVerify, type JWTPayload } from "jose";

import { db } from "@/lib/db";
import { riderProfiles, staffProfiles, users } from "@/lib/db/schema";
import {
  ROLE_PERMISSIONS,
  permissionsFor,
  type AppRole,
  type Permission,
  can,
} from "@/lib/permissions";

export const SESSION_COOKIE = "boda_session";
const SESSION_DAYS = 7;
const ISSUER = "boda-hailing";

export interface SessionUser {
  id: string;
  role: AppRole;
  fullName: string;
  phone: string;
  email: string | null;
  status: string;
  avatarUrl: string | null;
  permissions: Permission[];
}

export interface Session {
  user: SessionUser;
  expiresAt: number;
}

function secret(): Uint8Array {
  const value = process.env.AUTH_SECRET;
  if (!value || value.length < 24) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("AUTH_SECRET must be set to a random string of at least 24 characters.");
    }
    // Development fallback keeps local start-up friction low without shipping a
    // production secret. Never used when AUTH_SECRET is configured.
    return new TextEncoder().encode("dev-only-insecure-secret-change-me-please-32chars");
  }
  return new TextEncoder().encode(value);
}

interface TokenPayload extends JWTPayload {
  sub: string;
  role: AppRole;
}

export async function signSessionToken(userId: string, role: AppRole): Promise<string> {
  const expires = Math.floor(Date.now() / 1000) + SESSION_DAYS * 24 * 60 * 60;
  return new SignJWT({ role })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setSubject(userId)
    .setIssuer(ISSUER)
    .setIssuedAt()
    .setExpirationTime(expires)
    .sign(secret());
}

export async function createSession(userId: string, role: AppRole): Promise<void> {
  const token = await signSessionToken(userId, role);
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });
}

export async function destroySession(): Promise<void> {
  const store = await cookies();
  store.set(SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export async function readToken(token?: string | null): Promise<TokenPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret(), { issuer: ISSUER });
    if (!payload.sub) return null;
    return payload as TokenPayload;
  } catch {
    return null;
  }
}

/**
 * Resolves the current session from the signed cookie and re-reads the user so
 * suspensions and role changes take effect immediately (not only after expiry).
 * Memoised per request via React `cache`.
 */
export const getSession = cache(async (): Promise<Session | null> => {
  const store = await cookies();
  const payload = await readToken(store.get(SESSION_COOKIE)?.value);
  if (!payload) return null;

  const [row] = await db
    .select({
      id: users.id,
      role: users.role,
      fullName: users.fullName,
      phone: users.phone,
      email: users.email,
      status: users.status,
      avatarUrl: users.avatarUrl,
      riderStatus: riderProfiles.status,
      staffPermissions: staffProfiles.permissions,
    })
    .from(users)
    .leftJoin(riderProfiles, eq(riderProfiles.userId, users.id))
    .leftJoin(staffProfiles, eq(staffProfiles.userId, users.id))
    .where(eq(users.id, payload.sub))
    .limit(1);

  if (!row) return null;
  // Suspended/deactivated accounts lose access immediately. Rider application
  // status (pending/rejected/suspended) is surfaced inside the rider portal so the
  // rider can see the review outcome and the reason.
  if (row.status !== "ACTIVE") return null;

  const role = row.role as AppRole;
  return {
    user: {
      id: row.id,
      role,
      fullName: row.fullName,
      phone: row.phone,
      email: row.email,
      status: row.status,
      avatarUrl: row.avatarUrl,
      permissions: permissionsFor(role, row.staffPermissions),
    },
    expiresAt: (payload.exp ?? 0) * 1000,
  };
});

export function homeForRole(role: AppRole): string {
  switch (role) {
    case "SUPER_ADMIN":
    case "ADMIN":
    case "SUPPORT":
    case "FINANCE":
      return "/admin";
    case "RIDER":
      return "/rider";
    default:
      return "/app";
  }
}

export async function requireSession(): Promise<Session> {
  const session = await getSession();
  if (!session) redirect("/login");
  return session;
}

export async function requireRole(roles: AppRole[]): Promise<Session> {
  const session = await requireSession();
  if (!roles.includes(session.user.role)) {
    redirect(homeForRole(session.user.role));
  }
  return session;
}

export async function requirePermission(permission: Permission): Promise<Session> {
  const session = await requireSession();
  if (!can(session.user.permissions, permission)) {
    redirect("/forbidden");
  }
  return session;
}

export async function requireCustomer(): Promise<Session> {
  return requireRole(["CUSTOMER"]);
}

export async function requireRider(): Promise<Session> {
  return requireRole(["RIDER"]);
}

export async function requireStaff(): Promise<Session> {
  return requireRole(["SUPER_ADMIN", "ADMIN", "SUPPORT", "FINANCE"]);
}

/** API-route variant: returns null instead of redirecting. */
export async function apiSession(required?: Permission[]): Promise<Session | null> {
  const session = await getSession();
  if (!session) return null;
  if (required && required.length > 0 && !required.every((p) => session.user.permissions.includes(p))) {
    return null;
  }
  return session;
}

export async function clientContext(): Promise<{ ip: string; userAgent: string }> {
  const h = await headers();
  const forwarded = h.get("x-forwarded-for");
  return {
    ip: (forwarded ? forwarded.split(",")[0] : h.get("x-real-ip"))?.trim() || "unknown",
    userAgent: h.get("user-agent") || "unknown",
  };
}

export function rolePermissions(role: AppRole): Permission[] {
  return ROLE_PERMISSIONS[role] ?? [];
}
