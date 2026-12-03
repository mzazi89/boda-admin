import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AuthShell } from "@/components/auth/auth-shell";
import { LoginForm } from "@/components/auth/login-form";
import { getSession, homeForRole } from "@/lib/auth/session";
import { PORTAL } from "@/lib/portal";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage() {
  const session = await getSession();
  if (session) redirect(homeForRole(session.user.role));

  return (
    <AuthShell
      title="Welcome back"
      subtitle={
        PORTAL === "rider"
          ? "Sign in to send prices, run trips and track your earnings."
          : PORTAL === "admin"
            ? "Staff sign in for bookings, riders, finance and settings."
            : "Sign in to book a ride and track your trips."
      }
    >
      <LoginForm showDemo={process.env.NODE_ENV !== "production"} />
    </AuthShell>
  );
}
