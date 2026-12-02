import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AuthShell } from "@/components/auth/auth-shell";
import { LoginForm } from "@/components/auth/login-form";
import { getSession, homeForRole } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage() {
  const session = await getSession();
  if (session) redirect(homeForRole(session.user.role));

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Sign in to book a ride, accept trips or manage the platform."
    >
      <LoginForm showDemo={process.env.NODE_ENV !== "production"} />
    </AuthShell>
  );
}
