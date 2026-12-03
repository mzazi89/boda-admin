import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, MapPin, Navigation, Star } from "lucide-react";
import { eq } from "drizzle-orm";

import { db } from "@/lib/db";
import { rideOtp } from "@/lib/db/schema";
import { requireCustomer } from "@/lib/auth/session";
import { getRideDetail, listBookingQuotes } from "@/lib/bookings/queries";
import { readPickupCode } from "@/lib/bookings/engine";
import { getSettings } from "@/lib/settings";
import { STATUS_META, PAYMENT_METHOD_LABEL } from "@/lib/bookings/status";
import { formatKES, formatKenyanPhone } from "@/lib/money";
import { formatDateTime, cn } from "@/lib/utils";
import { PageHeader, SectionCard, DataRow } from "@/components/app/primitives";
import { UserAvatar, Alert } from "@/components/ui/misc";
import { QuoteList } from "@/components/customer/quote-list";
import { Button } from "@/components/ui/button";
import {
  CallRiderButton,
  CancelRideDialog,
  ConfirmCompletionButton,
  PaymentPanel,
  PickupCodeCard,
  RatingForm,
} from "@/components/customer/ride-actions";

const STEPS = ["SEARCHING", "RIDER_ASSIGNED", "RIDER_ARRIVING", "RIDER_ARRIVED", "TRIP_STARTED", "TRIP_COMPLETED"] as const;

export default async function RideDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireCustomer();
  const { id } = await params;

  const ride = await getRideDetail(id);
  if (!ride || ride.customerId !== session.user.id) notFound();

  const [settings, otpRow] = await Promise.all([
    getSettings(),
    db.select({ codeCipher: rideOtp.codeCipher }).from(rideOtp).where(eq(rideOtp.bookingId, id)).limit(1),
  ]);

  const quotes = ride.status === "SEARCHING" ? await listBookingQuotes(id) : [];
  const code = readPickupCode(otpRow[0]?.codeCipher);
  const stepIndex = STEPS.indexOf(ride.status as (typeof STEPS)[number]);
  const active = ride.status !== "TRIP_COMPLETED" && ride.status !== "CANCELLED";
  const cancelled = ride.status === "CANCELLED";
  const showCode = ["RIDER_ASSIGNED", "RIDER_ARRIVING", "RIDER_ARRIVED"].includes(ride.status) && code;
  const fare = ride.finalFare ?? ride.agreedFare ?? ride.estimatedFare;
  const paid = ride.payment?.status === "PAID";
  const simulated = process.env.NODE_ENV !== "production" || !process.env.DARAJA_CONSUMER_KEY;

  return (
    <div className="mx-auto max-w-xl space-y-3">
      <PageHeader
        eyebrow={ride.bookingCode}
        title={STATUS_META[ride.status].label}
        description={STATUS_META[ride.status].description}
        actions={<Button asChild variant="ghost" size="sm"><Link href="/app/rides"><ArrowLeft className="h-4 w-4" /> Rides</Link></Button>}
      />

      {active ? (
        <div className="flex items-center gap-1 rounded-2xl border border-ink-100 bg-white p-3">
          {STEPS.slice(0, 5).map((step, index) => (
            <span key={step} className={cn("h-1.5 flex-1 rounded-full", index <= stepIndex ? "bg-electric-600" : "bg-ink-100")} />
          ))}
        </div>
      ) : null}

      {cancelled ? (
        <Alert variant="destructive" title="Ride cancelled">
          {ride.cancellationReason ?? "This ride was cancelled."}
          {Number(ride.cancellationFee) > 0 ? ` Fee ${formatKES(ride.cancellationFee)}.` : " No fee charged."}
        </Alert>
      ) : null}

      {ride.status === "SEARCHING" ? <QuoteList quotes={quotes} /> : null}

      {showCode ? <PickupCodeCard code={code!} bookingId={ride.id} /> : null}

      {ride.rider ? (
        <div className="flex items-center gap-3 rounded-2xl border border-ink-100 bg-white p-3.5 shadow-soft">
          <UserAvatar name={ride.rider.fullName} src={ride.rider.avatarUrl} className="h-11 w-11" />
          <div className="min-w-0 flex-1">
            <p className="text-[13.5px] font-semibold text-ink-950">{ride.rider.fullName}</p>
            <p className="text-[11px] text-ink-500">{ride.rider.motorbikeRegNo} · {formatKenyanPhone(ride.rider.phone)}</p>
            <p className="flex items-center gap-1 text-[10.5px] text-amber-600">
              <Star className="h-2.5 w-2.5 fill-amber-400 text-amber-400" />
              {Number(ride.rider.ratingAvg ?? 5).toFixed(1)} · {ride.rider.completedTrips} trips
            </p>
          </div>
          <CallRiderButton phone={ride.rider.phone} name={ride.rider.fullName} />
        </div>
      ) : null}

      <div className="space-y-2 rounded-2xl border border-ink-100 bg-white p-3.5">
        <div className="flex gap-2">
          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-volt-600" />
          <p className="text-[12.5px] text-ink-800">{ride.pickupLocation}</p>
        </div>
        <div className="flex gap-2">
          <Navigation className="mt-0.5 h-3.5 w-3.5 shrink-0 text-electric-600" />
          <p className="text-[12.5px] text-ink-800">{ride.destination}</p>
        </div>
        {ride.instructions ? <p className="text-[11.5px] italic text-ink-500">“{ride.instructions}”</p> : null}
        <div className="divide-y divide-ink-100 border-t border-ink-100 pt-1">
          <DataRow label="Fare" value={<span className="tabular">{formatKES(fare)}</span>} />
          <DataRow
            label="Payment"
            value={
              ride.paymentMethod === "CASH"
                ? "Cash to rider"
                : `M-Pesa in-app · ${PAYMENT_METHOD_LABEL[ride.paymentMethod]}`
            }
          />
          <DataRow label="Requested" value={formatDateTime(ride.createdAt)} />
        </div>
      </div>

      {ride.status === "TRIP_COMPLETED" ? (
        <div className="space-y-2">
          <PaymentPanel
            bookingId={ride.id}
            amount={fare}
            paid={paid}
            receipt={ride.payment?.mpesaReceipt ?? null}
            phone={session.user.phone}
            simulated={simulated && ride.paymentMethod === "MPESA" && !paid}
          />
          <ConfirmCompletionButton bookingId={ride.id} confirmed={Boolean(ride.customerConfirmedAt)} />
          <RatingForm bookingId={ride.id} riderName={ride.rider?.fullName.split(" ")[0] ?? "your rider"} />
        </div>
      ) : null}

      {active ? (
        ride.status === "TRIP_STARTED" ? (
          <p className="rounded-2xl border border-ink-100 bg-white p-3 text-center text-[12px] text-ink-400">
            Trip in progress — contact support to cancel.
          </p>
        ) : (
          <CancelRideDialog
            bookingId={ride.id}
            fee={settings.cancellationFee}
            windowMinutes={settings.cancellationWindowMinutes}
            assigned={Boolean(ride.acceptedAt)}
          />
        )
      ) : null}

      {ride.history.length > 0 ? (
        <SectionCard title="Timeline" bodyClassName="p-3.5">
          <ul className="space-y-1.5">
            {ride.history.slice(0, 6).map((entry) => (
              <li key={entry.id} className="flex items-center justify-between text-[11.5px]">
                <span className="text-ink-700">{entry.note ?? STATUS_META[entry.status].label}</span>
                <span className="text-[10.5px] text-ink-400">{formatDateTime(entry.createdAt)}</span>
              </li>
            ))}
          </ul>
        </SectionCard>
      ) : null}
    </div>
  );
}
