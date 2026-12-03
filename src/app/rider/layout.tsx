import Link from "next/link";
import { Clock, ShieldAlert, ShieldCheck } from "lucide-react";

import { requireRider } from "@/lib/auth/session";
import { getRiderProfileBundle } from "@/lib/bookings/queries";
import { RiderShell } from "@/components/app/shells";
import { AutoRefresh } from "@/components/shared/auto-refresh";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/brand/logo";

export default async function RiderLayout({ children }: { children: React.ReactNode }) {
  const session = await requireRider();
  const profile = await getRiderProfileBundle(session.user.id);

  if (!profile) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-3 px-6 text-center">
        <Logo />
        <p className="mt-4 font-display text-lg font-bold text-ink-950">Rider profile missing</p>
        <p className="text-sm text-ink-500">Contact support so we can rebuild your rider profile.</p>
        <Button asChild className="mt-2"><Link href="/">Home</Link></Button>
      </div>
    );
  }

  if (profile.status !== "APPROVED") {
    const rejected = profile.status === "REJECTED";
    const suspended = profile.status === "SUSPENDED";
    return (
      <div className="flex min-h-dvh flex-col bg-ink-50">
        <header className="border-b border-ink-100 bg-white px-4 py-3.5"><Logo /></header>
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center px-5 py-10 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 text-amber-600 ring-1 ring-amber-100">
            {rejected || suspended ? <ShieldAlert className="h-6 w-6" /> : <Clock className="h-6 w-6" />}
          </span>
          <h1 className="mt-4 font-display text-xl font-extrabold text-ink-950">
            {rejected ? "Application not approved" : suspended ? "Account suspended" : "Application under review"}
          </h1>
          <p className="mt-2 text-[13px] leading-relaxed text-ink-500">
            {rejected
              ? profile.rejectedReason ?? "Our team could not verify your documents."
              : suspended
                ? "Contact support to resolve your account status."
                : "Our operations team is checking your ID, licence and motorcycle. You can sign in and go online once approved."}
          </p>
          <div className="mt-5 w-full space-y-2 rounded-2xl border border-ink-100 bg-white p-4 text-left text-[12px]">
            {[
              ["Name", profile.fullName],
              ["Motorcycle", profile.motorbikeRegNo],
              ["Status", profile.status],
            ].map(([label, value]) => (
              <div key={label} className="flex justify-between gap-3">
                <span className="text-ink-400">{label}</span>
                <span className="font-semibold text-ink-900">{value}</span>
              </div>
            ))}
          </div>
          <p className="mt-4 flex items-center gap-1.5 text-[11px] text-ink-400">
            <ShieldCheck className="h-3.5 w-3.5" /> Support: 0700 112 233
          </p>
        </div>
      </div>
    );
  }

  return (
    <RiderShell user={session.user} availability={profile.availability as "ONLINE" | "OFFLINE"}>
      <AutoRefresh seconds={8} />
      {children}
    </RiderShell>
  );
}
