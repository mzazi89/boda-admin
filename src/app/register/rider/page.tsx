import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { AuthShell } from "@/components/auth/auth-shell";
import { RiderRegisterForm } from "@/components/auth/rider-register-form";
import { getSession, homeForRole } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Rider application" };

export default async function RiderRegisterPage() {
  const session = await getSession();
  if (session) redirect(homeForRole(session.user.role));

  return (
    <AuthShell
      wide
      title="Become a BodaGo rider"
      subtitle="Join a vetted fleet. Keep 85% of every fare and withdraw to M-Pesa any day."
      footer={
        <p>
          Already applied?{" "}
          <Link href="/login" className="font-semibold text-electric-600 hover:underline">
            Sign in to track your application
          </Link>
          {" · "}
          <Link href="/register" className="font-semibold text-ink-900 hover:underline">
            Book as a customer instead
          </Link>
        </p>
      }
    >
      <RiderRegisterForm />
    </AuthShell>
  );
}
