import Link from "next/link";
import { ArrowLeft, BadgeCheck, Bike, ShieldCheck, Wallet } from "lucide-react";

import { Logo } from "@/components/brand/logo";
import { SITE } from "@/lib/site";

export function AuthShell({
  title,
  subtitle,
  children,
  footer,
  wide = false,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  wide?: boolean;
}) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      {/* Brand panel */}
      <aside className="relative hidden overflow-hidden bg-ink-950 p-10 lg:flex lg:flex-col lg:justify-between">
        <div className="absolute inset-0 grid-lines opacity-[0.13]" aria-hidden />
        <div
          className="absolute -left-24 top-1/3 h-72 w-72 rounded-full bg-electric-600/25 blur-3xl"
          aria-hidden
        />
        <div
          className="absolute -bottom-20 right-0 h-72 w-72 rounded-full bg-volt-500/15 blur-3xl"
          aria-hidden
        />

        <div className="relative">
          <Logo tone="light" />
        </div>

        <div className="relative max-w-md">
          <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-white/60">
            <span className="h-1.5 w-1.5 rounded-full bg-volt-400" />
            Built for Nairobi
          </p>
          <h2 className="font-display text-[34px] font-extrabold leading-[1.1] text-white">
            The boda you need.
            <br />
            <span className="text-electric-400">The fare you agreed.</span>
          </h2>
          <p className="mt-4 text-[15px] leading-relaxed text-white/60">{SITE.description}</p>

          <ul className="mt-8 space-y-3.5">
            {[
              { icon: BadgeCheck, text: "Every rider vetted: ID, licence and motorcycle verified" },
              { icon: Wallet, text: "Pay with M-Pesa STK push or cash — digital receipt every time" },
              { icon: ShieldCheck, text: "4-digit pickup code keeps the right rider on the right ride" },
            ].map((item) => (
              <li key={item.text} className="flex items-start gap-3 text-sm text-white/70">
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-white/10 text-volt-400">
                  <item.icon className="h-3.5 w-3.5" />
                </span>
                {item.text}
              </li>
            ))}
          </ul>
        </div>

        <div className="relative flex items-center gap-3 text-[11px] text-white/40">
          <Bike className="h-4 w-4" />
          <span>
            {SITE.city}, {SITE.country} · {SITE.timezone}
          </span>
        </div>
      </aside>

      {/* Form panel */}
      <main className="flex flex-col bg-white">
        <div className="flex items-center justify-between border-b border-ink-100 px-5 py-3.5 lg:hidden">
          <Logo />
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-ink-500"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Home
          </Link>
        </div>

        <div className="flex flex-1 items-center justify-center px-5 py-10 sm:px-8">
          <div className={wide ? "w-full max-w-2xl" : "w-full max-w-[420px]"}>
            <div className="mb-6 hidden lg:block">
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-ink-400 transition hover:text-ink-900"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Back to home
              </Link>
            </div>
            <h1 className="font-display text-[26px] font-extrabold tracking-tight text-ink-950">
              {title}
            </h1>
            {subtitle ? <p className="mt-1.5 text-sm leading-relaxed text-ink-500">{subtitle}</p> : null}
            <div className="mt-7">{children}</div>
            {footer ? <div className="mt-6 text-sm text-ink-500">{footer}</div> : null}
          </div>
        </div>

        <div className="px-6 pb-6 text-center text-[11px] text-ink-400">
          <p>© {new Date().getFullYear()} {SITE.name} · Fares in KES · Support {SITE.supportPhone}</p>
          <p className="mt-1.5 flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
            <Link href="/terms" className="font-semibold text-electric-600 hover:underline">Terms of Service</Link>
            <Link href="/privacy" className="font-semibold text-electric-600 hover:underline">Privacy Policy</Link>
            <a href={`https://wa.me/${SITE.supportPhone.replace(/\D/g, "")}`} target="_blank" rel="noreferrer" className="font-semibold text-electric-600 hover:underline">
              WhatsApp
            </a>
          </p>
        </div>
      </main>
    </div>
  );
}
