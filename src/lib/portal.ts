import type { AppRole } from "@/lib/permissions";

export type Portal = "customer" | "rider" | "admin";

/**
 * Every deployment is the same codebase, but each one is branded and routed for
 * a single audience. The Vercel project sets NEXT_PUBLIC_PORTAL at build time.
 */
const configured = process.env.NEXT_PUBLIC_PORTAL;

export const PORTAL: Portal =
  configured === "rider" || configured === "admin" ? configured : "customer";

export const PORTAL_URLS = {
  customer: "https://bodamzazi.vercel.app",
  rider: "https://bodamzazi-rider.vercel.app",
  admin: "https://bodamzazi-admin.vercel.app",
} as const;

const STAFF: AppRole[] = ["SUPER_ADMIN", "ADMIN", "SUPPORT", "FINANCE"];

export const PORTAL_META: Record<
  Portal,
  { label: string; title: string; audience: string; appHome: string }
> = {
  customer: {
    label: "BodaGo",
    title: "Boda boda hailing for Kenya",
    audience: "Passengers and guests",
    appHome: "/app",
  },
  rider: {
    label: "BodaGo Rider",
    title: "Set your price, keep your money",
    audience: "Verified boda riders",
    appHome: "/rider",
  },
  admin: {
    label: "BodaGo Admin",
    title: "Owner and staff console",
    audience: "Owner, admins, support and finance",
    appHome: "/admin",
  },
};

export function portalAllows(role: AppRole): boolean {
  if (PORTAL === "customer") return role === "CUSTOMER";
  if (PORTAL === "rider") return role === "RIDER";
  return STAFF.includes(role);
}

/** Human message shown when someone signs in on the wrong site. */
export function wrongPortalMessage(role: AppRole): string {
  if (PORTAL === "rider") {
    return role === "CUSTOMER"
      ? `Rider site. Book rides on the customer app at ${PORTAL_URLS.customer.replace("https://", "")}.`
      : `Rider site. Staff sign in at ${PORTAL_URLS.admin.replace("https://", "")}.`;
  }
  if (PORTAL === "admin") {
    return role === "RIDER"
      ? `Staff only. Riders sign in at ${PORTAL_URLS.rider.replace("https://", "")}.`
      : `Staff only. Customers book at ${PORTAL_URLS.customer.replace("https://", "")}.`;
  }
  return role === "RIDER"
    ? `Customer site. Riders use ${PORTAL_URLS.rider.replace("https://", "")}.`
    : `Customer site. Staff use ${PORTAL_URLS.admin.replace("https://", "")}.`;
}

export function portalOf(role: AppRole): Portal {
  if (role === "RIDER") return "rider";
  if (STAFF.includes(role)) return "admin";
  return "customer";
}
