import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, MapPin, Navigation, Receipt, Star, User } from "lucide-react";

import { requireRider } from "@/lib/auth/session";
import { getRideDetail } from "@/lib/bookings/queries";
import { getSettings } from "@/lib/settings";
import { splitCommission } from "@/lib/money";
import { STATUS_META, PAYMENT_METHOD_LABEL } from "@/lib/bookings/status";
import { formatKES } from "@/lib/money";
import { formatDateTime } from "@/lib/utils";
import { DataRow, PageHeader, SectionCard } from "@/components/app/primitives";
import { TripControls } from "@/components/rider/controls";
import { UserAvatar } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";

export default async function RiderRidePage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireRider();
  const { id } = await params;
  const ride = await getRideDetail(id);

  if (!ride || ride.riderId !== session.user.id) notFound();

  const settings = await getSettings();
  const fare = ride.finalFare ?? ride.agreedFare ?? ride.estimatedFare;
  const split = splitCommission(fare, settings.commissionType, settings.commissionValue);

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow={ride.bookingCode}
        title={STATUS_META[ride.status].label}
        description={STATUS_META[ride.status].description}
        actions={<Button asChild variant="ghost" size="sm"><Link href="/rider/rides"><ArrowLeft className="h-4 w-4" /> Trips</Link></Button>}
      />

      <div className="rounded-2xl border border-ink-100 bg-white p-4 shadow-soft">
        <div className="flex items-center gap-3">
          <UserAvatar name={ride.customer.fullName} className="h-11 w-11" />
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-1.5 text-[14px] font-semibold text-ink-950">
              <User className="h-3.5 w-3.5 text-ink-400" /> {ride.customer.fullName}
            </p>
            <p className="text-[11.5px] text-ink-500">Customer · {ride.paymentMethod === "MPESA" ? "M-Pesa" : "Cash"}</p>
          </div>
          <span className="font-display text-xl font-extrabold tabular text-ink-950">{formatKES(fare)}</span>
        </div>
      </div>

      <SectionCard title="Route">
        <div className="space-y-2">
          <div className="flex gap-2 rounded-xl bg-ink-50 p-3">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-volt-600" />
            <div>
              <p className="text-[10.5px] font-semibold uppercase tracking-wider text-ink-400">Pickup</p>
              <p className="text-[13px] font-medium text-ink-900">{ride.pickupLocation}</p>
            </div>
          </div>
          <div className="flex gap-2 rounded-xl bg-ink-50 p-3">
            <Navigation className="mt-0.5 h-4 w-4 shrink-0 text-electric-600" />
            <div>
              <p className="text-[10.5px] font-semibold uppercase tracking-wider text-ink-400">Destination</p>
              <p className="text-[13px] font-medium text-ink-900">{ride.destination}</p>
            </div>
          </div>
          {ride.instructions ? <p className="text-[12px] italic text-ink-600">“{ride.instructions}”</p> : null}
        </div>
      </SectionCard>

      <TripControls
        bookingId={ride.id}
        status={ride.status}
        estimatedFare={ride.agreedFare ?? ride.estimatedFare}
        customerPhone={ride.customer.phone}
        customerName={ride.customer.fullName}
      />

      <SectionCard title="Earnings breakdown">
        <DataRow label="Fare" value={formatKES(split.fare)} />
        <DataRow label={`Platform commission (${settings.commissionType === "PERCENTAGE" ? `${Number(settings.commissionValue)}%` : "fixed"})`} value={`- ${formatKES(split.commissionAmount)}`} />
        <DataRow label="You earn" value={<span className="text-volt-700">{formatKES(split.riderEarnings)}</span>} />
        <DataRow label="Payment" value={PAYMENT_METHOD_LABEL[ride.paymentMethod]} />
        <DataRow label="Requested" value={formatDateTime(ride.createdAt)} />
      </SectionCard>

      {ride.status === "TRIP_COMPLETED" ? (
        <SectionCard title="Receipt" description="Payment status">
          <DataRow label="Status" value={ride.payment?.status ?? "PENDING"} />
          <DataRow label="Amount" value={formatKES(ride.payment?.amount ?? fare)} />
          <DataRow label="M-Pesa receipt" value={ride.payment?.mpesaReceipt ?? "—"} />
          <Button asChild variant="ghost" size="sm" className="mt-2 w-full">
            <Link href="/rider/earnings"><Receipt className="h-4 w-4" /> View earnings</Link>
          </Button>
        </SectionCard>
      ) : null}

      {ride.history.length ? (
        <SectionCard title="Timeline">
          <ul className="space-y-2">
            {ride.history.map((entry) => (
              <li key={entry.id} className="flex items-start gap-2 text-[12px]">
                <Star className="mt-0.5 h-3 w-3 shrink-0 text-ink-300" />
                <div>
                  <p className="font-medium text-ink-800">{entry.note ?? STATUS_META[entry.status].label}</p>
                  <p className="text-[10.5px] text-ink-400">{formatDateTime(entry.createdAt)}</p>
                </div>
              </li>
            ))}
          </ul>
        </SectionCard>
      ) : null}
    </div>
  );
}
