import Link from "next/link";
import { Bike, ShieldCheck } from "lucide-react";

import { redirect } from "next/navigation";
import { Logo } from "@/components/brand/logo";
import { PORTAL, PORTAL_URLS } from "@/lib/portal";
import { SupportContacts } from "@/components/brand/support-contacts";
import { GuestBookingForm } from "@/components/customer/guest-booking-form";
import { getSettings, isWithinOperatingHours, operatingHoursLabel } from "@/lib/settings";
import { Alert } from "@/components/ui/misc";

export const metadata = { title: "Book a boda — no account needed" };
export const dynamic = "force-dynamic";

export default async function PublicBookPage() {
  if (PORTAL !== "customer") redirect(`${PORTAL_URLS.customer}/book`);

  const settings = await getSettings({ fresh: true });
  const open = isWithinOperatingHours(settings);

  return (
    <div className="min-h-dvh bg-ink-50">
      <header className="border-b border-ink-100 bg-white">
        <div className="mx-auto flex h-14 max-w-lg items-center justify-between px-4">
          <Logo name={settings.platformName} />
          <Link href="/login" className="text-[12.5px] font-semibold text-electric-600">Sign in</Link>
        </div>
      </header>

      <main className="mx-auto max-w-lg px-4 py-6">
        <h1 className="font-display text-2xl font-extrabold tracking-tight text-ink-950">Book a boda</h1>
        <p className="mt-1 flex items-center gap-1.5 text-[12.5px] text-ink-500">
          <ShieldCheck className="h-3.5 w-3.5 text-volt-600" /> No account needed. Pay cash to the rider.
        </p>

        {!open ? (
          <div className="mt-3">
            <Alert variant="warning" title="Closed right now">Booking hours: {operatingHoursLabel(settings)}</Alert>
          </div>
        ) : null}

        <div className="mt-4 rounded-2xl border border-ink-100 bg-white p-4 shadow-soft">
          <GuestBookingForm
            baseFare={settings.baseFare}
            perKmFare={settings.perKmFare}
            minimumFare={settings.minimumFare}
          />
        </div>

        <p className="mt-4 flex items-center justify-center gap-1.5 text-[11px] text-ink-400">
          <Bike className="h-3.5 w-3.5" /> Want history, M-Pesa and receipts?{" "}
          <Link href="/register" className="font-semibold text-ink-700 underline">Create an account</Link>
        </p>

        <div className="mt-4 flex flex-wrap justify-center gap-x-4 gap-y-1 text-[11px] font-semibold">
          <Link href="/terms" className="text-electric-600 hover:underline">Terms of Service</Link>
          <Link href="/privacy" className="text-electric-600 hover:underline">Privacy Policy</Link>
        </div>

        <div className="mt-6 border-t border-ink-100 pt-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-400">Customer care</p>
          <SupportContacts
            className="mt-2"
            phone={settings.supportPhone}
            whatsapp={settings.supportWhatsapp}
            email={settings.supportEmail}
            compact
          />
        </div>
      </main>
    </div>
  );
}
