import Link from "next/link";
import { ArrowRight, Banknote, LayoutDashboard, ShieldCheck, Smartphone, Wallet } from "lucide-react";

import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { SupportContacts } from "@/components/brand/support-contacts";
import { PORTAL_URLS } from "@/lib/portal";

export function PortalEntry({
  portal,
  platformName,
  supportPhone,
  supportWhatsapp,
  supportEmail,
  notice,
}: {
  portal: "rider" | "admin";
  platformName: string;
  supportPhone: string;
  supportWhatsapp: string | null;
  supportEmail: string | null;
  notice?: { title: string; body: string; href: string; label: string } | null;
}) {
  const rider = portal === "rider";

  return (
    <div className="min-h-dvh bg-ink-950 text-white">
      <header className="border-b border-white/10">
        <div className="mx-auto flex h-14 max-w-4xl items-center justify-between px-4">
          <div className="flex items-center gap-2">
            <Logo tone="light" href="/" name={platformName} />
            <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-volt-300">
              {rider ? "Rider" : "Admin"}
            </span>
          </div>
          <Button asChild size="sm" variant="volt">
            <Link href={rider ? "/login?next=/rider" : "/login?next=/admin"}>Sign in</Link>
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-12 sm:py-16">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-volt-400">
          {rider ? "For verified riders" : "Owner & staff"}
        </p>
        <h1 className="mt-2 max-w-xl font-display text-[34px] font-extrabold leading-[1.08] tracking-tight sm:text-[44px]">
          {rider ? (
            <>You set the price. <span className="text-volt-400">You keep the cash.</span></>
          ) : (
            <>Run every ride, <span className="text-volt-400">rider and shilling.</span></>
          )}
        </h1>
        <p className="mt-3 max-w-md text-[13.5px] leading-relaxed text-white/55">
          {rider
            ? "Send a price for each request. When the customer agrees, ride. 1% commission, cash in your hand, M-Pesa fares paid out in-app."
            : "Approve riders, watch live bookings, collect the 1% commission and pay withdrawals — from one console."}
        </p>

        <div className="mt-7 flex flex-wrap gap-2.5">
          <Button asChild size="lg" variant="volt">
            <Link href={rider ? "/register/rider" : "/login?next=/admin"}>
              {rider ? "Apply as a rider" : "Open the console"} <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
          <Button asChild size="lg" variant="outline" className="border-white/20 bg-transparent text-white hover:bg-white/10">
            <Link href={rider ? "/login?next=/rider" : "/login"}>
              {rider ? "Sign in" : "Staff sign in"}
            </Link>
          </Button>
        </div>

        {notice ? (
          <div className="mt-6 rounded-2xl border border-white/10 bg-white/5 p-4">
            <p className="text-[12.5px] font-semibold">{notice.title}</p>
            <p className="mt-0.5 text-[11.5px] leading-relaxed text-white/50">{notice.body}</p>
            <Link href={notice.href} className="mt-2 inline-block text-[12px] font-semibold text-volt-400">
              {notice.label} →
            </Link>
          </div>
        ) : null}

        <section className="mt-10 grid gap-2.5 sm:grid-cols-3">
          {(rider
            ? [
                { icon: Wallet, title: "Price every request", body: "The customer agrees before the trip starts." },
                { icon: Banknote, title: "Cash stays with you", body: "M-Pesa fares land in your wallet to withdraw." },
                { icon: ShieldCheck, title: "1% flat commission", body: "Small balance owed, capped at KES 200." },
              ]
            : [
                { icon: LayoutDashboard, title: "Live operations", body: "Bookings, riders online and open requests." },
                { icon: Wallet, title: "Money control", body: "1% commission, withdrawals, M-Pesa vs cash." },
                { icon: ShieldCheck, title: "Approvals", body: "Verify documents, suspend, audit every action." },
              ]
          ).map((item) => (
            <div key={item.title} className="rounded-xl border border-white/10 bg-white/[0.04] p-4">
              <item.icon className="h-4 w-4 text-volt-400" />
              <p className="mt-2 text-[12.5px] font-semibold">{item.title}</p>
              <p className="mt-0.5 text-[11px] leading-relaxed text-white/45">{item.body}</p>
            </div>
          ))}
        </section>

        <div className="mt-10 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-white/10 pt-5 text-[11.5px] font-semibold">
          <Link href={PORTAL_URLS.customer} className="text-white/60 hover:text-white">
            Customer app
          </Link>
          {rider ? (
            <Link href={PORTAL_URLS.admin} className="text-white/60 hover:text-white">Admin console</Link>
          ) : (
            <Link href={PORTAL_URLS.rider} className="text-white/60 hover:text-white">Rider app</Link>
          )}
          <Link href="/terms" className="text-white/60 hover:text-white">Terms</Link>
          <Link href="/privacy" className="text-white/60 hover:text-white">Privacy</Link>
        </div>

        <div className="mt-4 flex items-center gap-2 text-[11px] text-white/40">
          <Smartphone className="h-3.5 w-3.5" />
          Installable app · works on Android and iPhone
        </div>

        <SupportContacts
          className="mt-4"
          phone={supportPhone}
          whatsapp={supportWhatsapp}
          email={supportEmail}
          compact
        />
      </main>
    </div>
  );
}
