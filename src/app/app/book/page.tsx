import Link from "next/link";
import { ArrowLeft, Bike, Clock, ShieldCheck } from "lucide-react";

import { requireCustomer } from "@/lib/auth/session";
import { getSettings, isWithinOperatingHours, operatingHoursLabel } from "@/lib/settings";
import { getActiveCustomerRide } from "@/lib/bookings/queries";
import { BookingForm } from "@/components/customer/booking-form";
import { PageHeader } from "@/components/app/primitives";
import { Alert } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";

export const metadata = { title: "Book a ride" };

export default async function BookPage() {
  const session = await requireCustomer();
  const [settings, active] = await Promise.all([getSettings({ fresh: true }), getActiveCustomerRide(session.user.id)]);
  const open = isWithinOperatingHours(settings);

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <PageHeader
        eyebrow="New ride"
        title="Where are you going?"
        description="Type the exact pickup point and destination — a shop, gate, stage or building. No map needed."
        actions={<Button asChild variant="ghost" size="sm"><Link href="/app"><ArrowLeft className="h-4 w-4" /> Back</Link></Button>}
      />

      {active ? (
        <Alert variant="warning" title="You already have a ride in progress">
          Finish or cancel {active.code} before booking another.{" "}
          <Link href={`/app/rides/${active.id}`} className="font-semibold underline">Open ride</Link>
        </Alert>
      ) : null}

      {!open ? (
        <Alert variant="warning" title="We are closed right now">
          Booking is available {operatingHoursLabel(settings)}. You can still browse your past rides.
        </Alert>
      ) : null}

      {!settings.paymentMethods.mpesa && !settings.paymentMethods.cash ? (
        <Alert variant="destructive" title="Payments temporarily disabled">
          No payment method is enabled. Please try again later.
        </Alert>
      ) : null}

      <BookingForm
        baseFare={settings.baseFare}
        perKmFare={settings.perKmFare}
        minimumFare={settings.minimumFare}
        mpesaEnabled={settings.paymentMethods.mpesa}
        cashEnabled={settings.paymentMethods.cash}
        defaultPickup={null}
        customerPhone={session.user.phone}
      />

      <div className="grid gap-2 sm:grid-cols-3">
        {[
          { icon: Bike, title: "Verified riders", body: "ID, licence and motorcycle checked" },
          { icon: ShieldCheck, title: "Pickup code", body: "Ride starts only after code check" },
          { icon: Clock, title: "Service hours", body: operatingHoursLabel(settings) },
        ].map((item) => (
          <div key={item.title} className="rounded-xl border border-ink-100 bg-white p-3">
            <item.icon className="h-4 w-4 text-electric-600" />
            <p className="mt-1.5 text-[12px] font-semibold text-ink-900">{item.title}</p>
            <p className="text-[11px] leading-snug text-ink-500">{item.body}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
