import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight } from "lucide-react";

import { Logo } from "@/components/brand/logo";
import { SupportContacts } from "@/components/brand/support-contacts";
import { Button } from "@/components/ui/button";
import { getSettings, operatingHoursLabel } from "@/lib/settings";
import { getSession } from "@/lib/auth/session";
import { PORTAL, PORTAL_URLS, portalOf, wrongPortalMessage } from "@/lib/portal";
import { PortalEntry } from "@/components/portal/portal-entry";
import { formatKES } from "@/lib/money";
import { SITE } from "@/lib/site";

export default async function LandingPage() {
  const settings = await getSettings();

  if (PORTAL !== "customer") {
    const session = await getSession();
    const role = session?.user.role;

    if (PORTAL === "rider" && role === "RIDER") redirect("/rider");
    if (PORTAL === "admin" && role && portalOf(role) === "admin") redirect("/admin");

    const notice =
      role && portalOf(role) !== PORTAL
        ? {
            title: `You are signed in as ${session!.user.fullName}`,
            body: wrongPortalMessage(role),
            href: PORTAL_URLS[portalOf(role)],
            label: "Open my app",
          }
        : null;

    return (
      <PortalEntry
        portal={PORTAL}
        platformName={settings.platformName}
        supportPhone={settings.supportPhone}
        supportWhatsapp={settings.supportWhatsapp}
        supportEmail={settings.supportEmail}
        notice={notice}
      />
    );
  }

  return (
    <div className="min-h-dvh bg-white">
      <header className="border-b border-ink-100">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4">
          <Logo name={settings.platformName} />
          <div className="flex items-center gap-2">
            <Button asChild variant="ghost" size="sm"><Link href="/login">Sign in</Link></Button>
            <Button asChild size="sm" variant="electric"><Link href="/book">Book a boda</Link></Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4">
        <section className="py-12 sm:py-16">
          <h1 className="max-w-xl font-display text-[34px] font-extrabold leading-[1.08] tracking-tight text-ink-950 sm:text-[46px]">
            Book a boda. <span className="text-electric-600">No map, no haggling.</span>
          </h1>
          <p className="mt-3 max-w-md text-[14px] leading-relaxed text-ink-500">
            Type your pickup and destination. Riders send their price, you agree it, then share a 4-digit code. Cash to the rider, or M-Pesa in-app.
          </p>
          <div className="mt-6 flex flex-wrap gap-2.5">
            <Button asChild size="lg" variant="electric"><Link href="/book">Request a ride <ArrowRight className="h-4 w-4" /></Link></Button>
            <Button asChild size="lg" variant="outline"><Link href="/register/rider">Earn as a rider</Link></Button>
          </div>
          <p className="mt-3 text-[11.5px] text-ink-400">No account needed to book · Open {operatingHoursLabel(settings)}</p>
        </section>

        <section className="grid grid-cols-3 gap-3 border-t border-ink-100 py-6">
          {[
            { label: "Guide base", value: formatKES(settings.baseFare) },
            { label: "Guide per km", value: formatKES(settings.perKmFare) },
            { label: "Minimum", value: formatKES(settings.minimumFare) },
          ].map((item) => (
            <div key={item.label}>
              <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-ink-400">{item.label}</p>
              <p className="mt-1 font-display text-lg font-bold tabular text-ink-950">{item.value}</p>
            </div>
          ))}
        </section>

        <section className="grid gap-2 border-t border-ink-100 py-6 sm:grid-cols-3">
          {[
            { title: "Verified riders", body: "ID, licence and motorbike checked before approval." },
            { title: "You agree the price", body: "The rider sends a price. Nothing moves until you accept." },
            { title: "Pay your way", body: "Cash to the rider or M-Pesa STK push. Receipt every time." },
          ].map((item) => (
            <div key={item.title} className="rounded-xl border border-ink-100 p-4">
              <p className="text-[12.5px] font-semibold text-ink-950">{item.title}</p>
              <p className="mt-1 text-[11.5px] leading-relaxed text-ink-500">{item.body}</p>
            </div>
          ))}
        </section>
      </main>

      <footer className="border-t border-ink-100 bg-ink-50/60">
        <div className="mx-auto max-w-5xl px-4 py-6">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-400">Customer care</p>
          <SupportContacts
            className="mt-2"
            phone={settings.supportPhone}
            whatsapp={settings.supportWhatsapp}
            email={settings.supportEmail}
          />
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11.5px] font-semibold">
            <Link href="/terms" className="text-electric-600 hover:underline">Terms of Service</Link>
            <Link href="/privacy" className="text-electric-600 hover:underline">Privacy Policy</Link>
            <Link href="/book" className="text-ink-500 hover:text-ink-900">Book a ride</Link>
            <Link href={PORTAL_URLS.rider} className="text-ink-500 hover:text-ink-900">Rider app</Link>
            <Link href={PORTAL_URLS.admin} className="text-ink-500 hover:text-ink-900">Admin</Link>
          </div>
          <div className="mt-3 flex flex-col gap-1 text-[11px] text-ink-500 sm:flex-row sm:items-center sm:justify-between">
            <span>{SITE.city}, {SITE.country}</span>
            <span>© {new Date().getFullYear()} {settings.platformName} · Prices in KES</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
