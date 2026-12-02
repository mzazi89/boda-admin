import Link from "next/link";
import { ArrowRight, BadgeCheck, Bike, Banknote, Clock, MapPin, PhoneCall, ShieldCheck, Star, Users, Wallet } from "lucide-react";

import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { getSettings, operatingHoursLabel } from "@/lib/settings";
import { formatKES } from "@/lib/money";
import { SITE } from "@/lib/site";

export default async function LandingPage() {
  const settings = await getSettings();
  const steps = [
    { icon: MapPin, title: "Type your pickup", body: "No map pin, no GPS guesswork. Describe the exact spot — a shop, gate or stage." },
    { icon: Bike, title: "A rider accepts", body: "Approved, online riders nearby get the request. The first to accept gets the ride." },
    { icon: ShieldCheck, title: "Share your pickup code", body: "A 4-digit code confirms the right rider before the trip starts." },
    { icon: Wallet, title: "Pay how you like", body: "M-Pesa STK push on your phone or cash to the rider. Digital receipt either way." },
  ];

  return (
    <div className="min-h-dvh bg-white">
      <header className="sticky top-0 z-40 border-b border-ink-100 bg-white/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Logo name={settings.platformName} />
          <nav className="hidden items-center gap-6 text-[13px] font-semibold text-ink-600 md:flex">
            <a href="#how-it-works" className="hover:text-ink-950">How it works</a>
            <a href="#riders" className="hover:text-ink-950">For riders</a>
            <a href="#fares" className="hover:text-ink-950">Fares</a>
          </nav>
          <div className="flex items-center gap-2">
            <Button asChild variant="ghost" size="sm"><Link href="/login">Sign in</Link></Button>
            <Button asChild size="sm" variant="electric"><Link href="/register">Get started</Link></Button>
          </div>
        </div>
      </header>

      <section className="relative overflow-hidden border-b border-ink-100">
        <div className="absolute inset-0 grid-lines opacity-60" aria-hidden />
        <div className="absolute -right-24 top-10 h-72 w-72 rounded-full bg-electric-200/50 blur-3xl" aria-hidden />
        <div className="relative mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:px-6 lg:grid-cols-2 lg:py-20">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-ink-200 bg-white px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-500">
              <span className="h-1.5 w-1.5 rounded-full bg-volt-500" /> {SITE.city}, {SITE.country}
            </p>
            <h1 className="mt-5 font-display text-[38px] font-extrabold leading-[1.05] tracking-tight text-ink-950 sm:text-[52px]">
              The boda you need.
              <br />
              <span className="text-electric-600">The fare you agreed.</span>
            </h1>
            <p className="mt-4 max-w-lg text-[15px] leading-relaxed text-ink-500">{SITE.description}</p>
            <div className="mt-7 flex flex-wrap gap-2.5">
              <Button asChild size="xl" variant="electric"><Link href="/register">Book a ride <ArrowRight className="h-4 w-4" /></Link></Button>
              <Button asChild size="xl" variant="outline"><Link href="/register/rider">Apply as a rider</Link></Button>
            </div>
            <dl className="mt-8 grid max-w-md grid-cols-3 gap-4">
              {[
                { label: "Base fare", value: formatKES(settings.baseFare) },
                { label: "Minimum", value: formatKES(settings.minimumFare) },
                { label: "Per km", value: formatKES(settings.perKmFare) },
              ].map((item) => (
                <div key={item.label}>
                  <dt className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-ink-400">{item.label}</dt>
                  <dd className="mt-1 font-display text-lg font-bold tabular text-ink-950">{item.value}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="relative">
            <div className="rounded-3xl border border-ink-100 bg-white p-4 shadow-lift">
              <div className="flex items-center justify-between rounded-2xl bg-ink-950 px-4 py-3 text-white">
                <span className="text-[12px] font-semibold">Your ride</span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-volt-500/15 px-2 py-0.5 text-[10.5px] font-bold text-volt-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-volt-400" /> Rider arriving
                </span>
              </div>
              <div className="mt-4 space-y-3">
                <div className="rounded-xl border border-ink-100 p-3">
                  <p className="text-[10.5px] font-semibold uppercase tracking-wider text-ink-400">Pickup</p>
                  <p className="mt-0.5 text-[13px] font-semibold text-ink-900">Kenyatta Avenue, outside Bata</p>
                </div>
                <div className="rounded-xl border border-ink-100 p-3">
                  <p className="text-[10.5px] font-semibold uppercase tracking-wider text-ink-400">Destination</p>
                  <p className="mt-0.5 text-[13px] font-semibold text-ink-900">Westgate Mall, Westlands</p>
                </div>
                <div className="flex items-center justify-between rounded-xl bg-ink-50 px-3 py-2.5">
                  <span className="text-[12px] text-ink-500">Estimated fare</span>
                  <span className="font-display text-lg font-bold tabular text-ink-950">{formatKES("176.00")}</span>
                </div>
                <div className="flex items-center gap-3 rounded-xl border border-volt-200 bg-volt-50 p-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-ink-950 text-[11px] font-bold text-white">JM</span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[12.5px] font-semibold text-ink-900">John Mwangi</p>
                    <p className="text-[11px] text-ink-500">KMFA 123B · Boxer BM 150</p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-volt-800"><Star className="h-3 w-3" /> 4.9</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="how-it-works" className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <h2 className="font-display text-2xl font-extrabold tracking-tight text-ink-950 sm:text-3xl">How it works</h2>
        <p className="mt-1.5 max-w-xl text-sm text-ink-500">Four steps, no maps, no haggling at the stage.</p>
        <div className="mt-7 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((step, index) => (
            <div key={step.title} className="rounded-2xl border border-ink-100 bg-white p-5 shadow-soft">
              <div className="flex items-center justify-between">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-ink-950 text-volt-400"><step.icon className="h-4 w-4" /></span>
                <span className="font-display text-2xl font-extrabold text-ink-100">0{index + 1}</span>
              </div>
              <p className="mt-3 font-display text-[14px] font-semibold text-ink-950">{step.title}</p>
              <p className="mt-1 text-[12.5px] leading-relaxed text-ink-500">{step.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="riders" className="border-y border-ink-100 bg-ink-950 text-white">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-14 sm:px-6 lg:grid-cols-2">
          <div>
            <h2 className="font-display text-2xl font-extrabold tracking-tight sm:text-3xl">Ride with us, keep 85%</h2>
            <p className="mt-2 max-w-lg text-[14px] leading-relaxed text-white/60">
              Vetted fleet, daily M-Pesa withdrawals, transparent commission. Your documents are
              verified once, then you go online and earn.
            </p>
            <Button asChild size="lg" variant="volt" className="mt-6"><Link href="/register/rider">Start your application</Link></Button>
          </div>
          <ul className="space-y-3">
            {[
              { icon: Banknote, text: `Withdraw your balance to M-Pesa any day (minimum KES 100)` },
              { icon: Users, text: "Ride requests pushed live to approved online riders" },
              { icon: Clock, text: `Operations ${operatingHoursLabel(settings)}` },
              { icon: BadgeCheck, text: "ID, licence and motorcycle verified before approval" },
            ].map((item) => (
              <li key={item.text} className="flex items-start gap-3 rounded-xl border border-white/10 bg-white/5 p-3.5">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-volt-500/15 text-volt-400"><item.icon className="h-3.5 w-3.5" /></span>
                <span className="text-[13px] leading-relaxed text-white/75">{item.text}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section id="fares" className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <h2 className="font-display text-2xl font-extrabold tracking-tight text-ink-950 sm:text-3xl">Fares and payments</h2>
        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-ink-100 p-5">
            <p className="label-xs">Fare formula</p>
            <p className="mt-2 text-[13px] leading-relaxed text-ink-600">
              Base {formatKES(settings.baseFare)} + {formatKES(settings.perKmFare)}/km when you give a distance,
              never below {formatKES(settings.minimumFare)}. The estimate is shown before you confirm.
            </p>
          </div>
          <div className="rounded-2xl border border-ink-100 p-5">
            <p className="label-xs">Payments</p>
            <p className="mt-2 text-[13px] leading-relaxed text-ink-600">
              M-Pesa STK push to your phone or cash to the rider. Every ride produces a digital receipt in your account.
            </p>
          </div>
          <div className="rounded-2xl border border-ink-100 p-5">
            <p className="label-xs">Cancellations</p>
            <p className="mt-2 text-[13px] leading-relaxed text-ink-600">
              Free within {settings.cancellationWindowMinutes} minutes of a rider accepting. After that a
              {" "}{formatKES(settings.cancellationFee)} fee applies. Nothing is charged while still searching.
            </p>
          </div>
        </div>
      </section>

      <footer className="border-t border-ink-100 bg-ink-50/60">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <Logo name={settings.platformName} />
          <p className="text-[12px] text-ink-500">
            {settings.contactAddress ?? "Nairobi, Kenya"} · <a className="inline-flex items-center gap-1 font-semibold text-ink-800" href={`tel:${settings.supportPhone}`}><PhoneCall className="h-3 w-3" /> {settings.supportPhone}</a>
          </p>
          <p className="text-[11px] text-ink-400">© {new Date().getFullYear()} {settings.platformName} · Fares in KES · Africa/Nairobi</p>
        </div>
      </footer>
    </div>
  );
}
