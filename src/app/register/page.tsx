import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { AuthShell } from "@/components/auth/auth-shell";
import { RegisterForm } from "@/components/auth/register-form";
import { getSession, homeForRole } from "@/lib/auth/session";
import { PORTAL } from "@/lib/portal";

export const metadata: Metadata = { title: "Create your account" };

export default async function RegisterPage() {
  const session = await getSession();
  if (session) redirect(homeForRole(session.user.role));

  // Riders and staff sign up on their own site.
  if (PORTAL === "rider") redirect("/register/rider");
  if (PORTAL === "admin") redirect("/login");

  return (
    <AuthShell
      title="Create your account"
      subtitle="Book a boda in under a minute. Pay with M-Pesa or cash."
      footer={
        <p>
          Already riding with us?{" "}
          <Link href="/login" className="font-semibold text-electric-600 hover:underline">
            Sign in
          </Link>
          {" · "}
          <Link href="/register/rider" className="font-semibold text-ink-900 hover:underline">
            Apply as a rider
          </Link>
        </p>
      }
    >
      <RegisterForm />
    </AuthShell>
  );
}
