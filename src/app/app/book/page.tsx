import Link from "next/link";
import { ArrowLeft } from "lucide-react";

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
    <div className="mx-auto max-w-2xl space-y-4">
      <PageHeader
        eyebrow="New ride"
        title="Where are you going?"
        actions={<Button asChild variant="ghost" size="sm"><Link href="/app"><ArrowLeft className="h-4 w-4" /> Back</Link></Button>}
      />

      {active ? (
        <Alert variant="warning" title="Ride already in progress">
          Finish or cancel {active.code} first.{" "}
          <Link href={`/app/rides/${active.id}`} className="font-semibold underline">Open ride</Link>
        </Alert>
      ) : null}

      {!open ? (
        <Alert variant="warning" title="Closed right now">
          Booking hours: {operatingHoursLabel(settings)}
        </Alert>
      ) : null}

      {!settings.paymentMethods.mpesa && !settings.paymentMethods.cash ? (
        <Alert variant="destructive" title="Payments disabled">
          No payment method is enabled right now.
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

    </div>
  );
}
