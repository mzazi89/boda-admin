import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { Logo } from "@/components/brand/logo";
import { SupportContacts } from "@/components/brand/support-contacts";

export function LegalShell({
  title,
  updated,
  intro,
  settings,
  children,
}: {
  title: string;
  updated: string;
  intro: string;
  settings: {
    platformName: string;
    supportPhone: string;
    supportWhatsapp: string | null;
    supportEmail: string | null;
  };
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-dvh bg-white">
      <header className="border-b border-ink-100">
        <div className="mx-auto flex h-14 max-w-3xl items-center justify-between px-4">
          <Logo name={settings.platformName} />
          <Link href="/" className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-ink-500 hover:text-ink-900">
            <ArrowLeft className="h-3.5 w-3.5" /> Home
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-8">
        <h1 className="font-display text-[28px] font-extrabold tracking-tight text-ink-950">{title}</h1>
        <p className="mt-1 text-[11.5px] text-ink-400">Last updated {updated}</p>
        <p className="mt-3 text-[13px] leading-relaxed text-ink-600">{intro}</p>

        <div className="mt-6 space-y-5 text-[13px] leading-relaxed text-ink-700">{children}</div>

        <div className="mt-10 rounded-2xl border border-ink-100 bg-ink-50/60 p-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-400">Questions or requests</p>
          <p className="mt-1 text-[12.5px] text-ink-600">
            Contact {settings.platformName} customer care and we will respond within 7 days.
          </p>
          <SupportContacts
            className="mt-2.5"
            phone={settings.supportPhone}
            whatsapp={settings.supportWhatsapp}
            email={settings.supportEmail}
            compact
          />
        </div>

        <div className="mt-6 flex flex-wrap gap-4 border-t border-ink-100 pt-4 text-[12px] font-semibold">
          <Link href="/terms" className="text-electric-600 hover:underline">Terms of Service</Link>
          <Link href="/privacy" className="text-electric-600 hover:underline">Privacy Policy</Link>
          <Link href="/book" className="text-ink-500 hover:text-ink-900">Book a ride</Link>
        </div>
      </main>
    </div>
  );
}

export function LegalSection({ heading, children }: { heading: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="font-display text-[15px] font-bold text-ink-950">{heading}</h2>
      <div className="mt-1.5 space-y-2">{children}</div>
    </section>
  );
}
