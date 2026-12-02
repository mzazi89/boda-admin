import { NextResponse, type NextRequest } from "next/server";
import { jwtVerify } from "jose";

const SESSION_COOKIE = "boda_session";

const STAFF = new Set(["SUPER_ADMIN", "ADMIN", "SUPPORT", "FINANCE"]);

function secret(): Uint8Array {
  return new TextEncoder().encode(
    process.env.AUTH_SECRET ?? "dev-only-insecure-secret-change-me-please-32chars",
  );
}

function homeFor(role: string): string {
  if (STAFF.has(role)) return "/admin";
  if (role === "RIDER") return "/rider";
  return "/app";
}

/**
 * Edge guard: verifies the signed session cookie and keeps each portal separate
 * before a page renders. Role mutations and account status are re-checked on the
 * server (see getSession) because middleware cannot reach the database.
 */
export async function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const token = request.cookies.get(SESSION_COOKIE)?.value;

  let role: string | null = null;
  if (token) {
    try {
      const { payload } = await jwtVerify(token, secret(), { issuer: "boda-hailing" });
      role = typeof payload.role === "string" ? payload.role : null;
    } catch {
      role = null;
    }
  }

  if (!role) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = `?next=${encodeURIComponent(pathname + search)}`;
    return NextResponse.redirect(url);
  }

  const isAdminArea = pathname.startsWith("/admin");
  const isRiderArea = pathname.startsWith("/rider");
  const isCustomerArea = pathname.startsWith("/app");

  const allowed =
    (isAdminArea && STAFF.has(role)) ||
    (isRiderArea && role === "RIDER") ||
    (isCustomerArea && role === "CUSTOMER");

  if (!allowed) {
    const url = request.nextUrl.clone();
    url.pathname = homeFor(role);
    url.search = "";
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/app/:path*", "/rider/:path*", "/admin/:path*"],
};
