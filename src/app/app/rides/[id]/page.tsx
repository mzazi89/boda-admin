import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Bike, Check, MapPin, Navigation, Receipt, Star, Timer, User } from "lucide-react";
import { eq } from "drizzle-orm";

import { db } from "@/lib/db";
import { rideOtp } from "@/lib/db/schema";
import { requireCustomer } from "@/lib/auth/session";
import { getRideDetail } from "@/lib/bookings/queries";
import { readPickupCode } from "@/lib/bookings/engine";
import { getSettings } from "@/lib/settings";
import { STATUS_META, PAYMENT_METHOD_LABEL } from "@/lib/bookings/status";
import { formatKES, formatKenyanPhone } from "@/lib/money";
import { formatDateTime, cn } from "@/lib/utils";
import { PageHeader, SectionCard, DataRow } from "@/components/app/primitives";
import { UserAvatar, Alert } from "@/components/ui/misc";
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

  const code = readPickupCode(otpRow[0]?.codeCipher);
  const stepIndex = STEPS.indexOf(ride.status as (typeof STEPS)[number]);
  const active = ride.status !== "TRIP_COMPLETED" && ride.status !== "CANCELLED";
  const cancelled = ride.status === "CANCELLED";
  const showCode = ["RIDER_ASSIGNED", "RIDER_ARRIVING", "RIDER_ARRIVED"].includes(ride.status) && code;
  const fare = ride.finalFare ?? ride.estimatedFare;
  const paid = ride.payment?.status === "PAID";
  const simulated = process.env.NODE_ENV !== "production" || !process.env.DARAJA_CONSUMER_KEY;

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <PageHeader
        eyebrow={ride.bookingCode}
        title={STATUS_META[ride.status].label}
        description={STATUS_META[ride.status].description}
        actions={<Button asChild variant="ghost" size="sm"><Link href="/app/rides"><ArrowLeft className="h-4 w-4" /> All rides</Link></Button>}
      />

      {active ? (
        <div className="overflow-hidden rounded-2xl border border-electric-200 bg-white shadow-soft">
          <div className="flex items-center gap-2 bg-electric-600 px-4 py-2.5 text-white">
            <Timer className="h-4 w-4" />
            <span className="text-[12px] font-semibold">Live status · updates every few seconds</span>
          </div>
          <ol className="space-y-0 p-4">
            {STEPS.map((step, index) => {
              const done = !cancelled && index < stepIndex;
              const current = !cancelled && index === stepIndex;
              return (
                <li key={step} className="flex gap-3">
                  <div className="flex flex-col items-center">
                    <span
                      className={cn(
                        "flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-bold",
                        done && "bg-volt-500 text-ink-950",
                        current && "bg-electric-600 text-white ring-4 ring-electric-100",
                        !done && !current && "bg-ink-100 text-ink-400",
                      )}
                    >
                      {done ? <Check className="h-3 w-3" /> : index + 1}
                    </span>
                    {index < STEPS.length - 1 ? (
                      <span className={cn("my-0.5 h-6 w-0.5", done ? "bg-volt-400" : "bg-ink-100")} />
                    ) : null}
                  </div>
                  <div className={cn("pb-1", index === STEPS.length - 1 && "pb-0")}>
                    <p className={cn("text-[12.5px] font-semibold", current ? "text-electric-700" : done ? "text-ink-800" : "text-ink-400")}>
                      {STATUS_META[step].label}
                    </p>
                    {current ? <p className="text-[11px] text-ink-500">{STATUS_META[step].description}</p> : null}
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      ) : null}

      {cancelled ? (
        <Alert variant="destructive" title="Ride cancelled">
          {ride.cancellationReason ?? "This ride was cancelled."}
          {Number(ride.cancellationFee) > 0 ? ` A cancellation fee of ${formatKES(ride.cancellationFee)} applies.` : " No fee was charged."}
        </Alert>
      ) : null}

      {ride.rider ? (
        <div className="rounded-2xl border border-ink-100 bg-white p-4 shadow-soft">
          <div className="flex items-center gap-3">
            <UserAvatar name={ride.rider.fullName} src={ride.rider.avatarUrl} className="h-12 w-12" />
            <div className="min-w-0 flex-1">
              <p className="text-[14px] font-semibold text-ink-950">{ride.rider.fullName}</p>
              <p className="text-[11.5px] text-ink-500">
                {ride.rider.motorbikeRegNo}
                {ride.rider.motorbikeModel ? ` · ${ride.rider.motorbikeModel}` : ""}
              </p>
              <p className="mt-0.5 flex items-center gap-2 text-[11px] text-ink-400">
                <span className="inline-flex items-center gap-0.5 font-semibold text-amber-600">
                  <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                  {Number(ride.rider.ratingAvg ?? 5).toFixed(1)}
                </span>
                · {ride.rider.completedTrips} trips · {formatKenyanPhone(ride.rider.phone)}
              </p>
            </div>
          </div>
          <div className="mt-3 flex gap-2">
            <CallRiderButton phone={ride.rider.phone} name={ride.rider.fullName} />
            <span className="inline-flex flex-1 items-center justify-center rounded-xl border border-ink-200 px-3 text-[11.5px] font-medium text-ink-500">
              Keep this trip inside the app
            </span>
          </div>
        </div>
      ) : null}

      {showCode ? <PickupCodeCard code={code!} bookingId={ride.id} /> : null}

      <SectionCard title="Trip details">
        <div className="space-y-1">
          <div className="flex gap-3 rounded-xl bg-ink-50/70 p-3">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-volt-600" />
            <div>
              <p className="text-[10.5px] font-semibold uppercase tracking-wider text-ink-400">Pickup</p>
              <p className="text-[13px] font-medium text-ink-900">{ride.pickupLocation}</p>
            </div>
          </div>
          <div className="flex gap-3 rounded-xl bg-ink-50/70 p-3">
            <Navigation className="mt-0.5 h-4 w-4 shrink-0 text-electric-600" />
            <div>
              <p className="text-[10.5px] font-semibold uppercase tracking-wider text-ink-400">Destination</p>
              <p className="text-[13px] font-medium text-ink-900">{ride.destination}</p>
            </div>
          </div>
          {ride.instructions ? (
            <p className="rounded-xl border border-ink-100 p-3 text-[12px] italic text-ink-600">“{ride.instructions}”</p>
          ) : null}
        </div>

        <div className="mt-3 divide-y divide-ink-100 border-t border-ink-100 pt-1">
          <DataRow label="Fare" value={<span className="tabular">{formatKES(fare)}</span>} />
          <DataRow label="Payment" value={PAYMENT_METHOD_LABEL[ride.paymentMethod]} />
          <DataRow label="Requested" value={formatDateTime(ride.createdAt)} />
          {ride.distanceKm ? <DataRow label="Distance given" value={`${ride.distanceKm} km`} /> : null}
          {ride.completedAt ? <DataRow label="Completed" value={formatDateTime(ride.completedAt)} /> : null}
        </div>
      </SectionCard>

      {ride.status === "TRIP_COMPLETED" ? (
        <div className="space-y-3">
          <PaymentPanel
            bookingId={ride.id}
            amount={fare}
            paid={paid}
            receipt={ride.payment?.mpesaReceipt ?? null}
            phone={session.user.phone}
            simulated={simulated && ride.paymentMethod === "MPESA" && !paid}
          />
          <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-ink-100 bg-white p-4">
            <ConfirmCompletionButton bookingId={ride.id} confirmed={Boolean(ride.customerConfirmedAt)} />
            <Button asChild variant="ghost" size="sm">
              <Link href="/app/payments"><Receipt className="h-4 w-4" /> Receipts</Link>
            </Button>
          </div>
          <RatingForm bookingId={ride.id} riderName={ride.rider?.fullName.split(" ")[0] ?? "your rider"} />
        </div>
      ) : null}

      {active ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-ink-100 bg-white p-4">
          <p className="flex items-center gap-2 text-[12px] text-ink-500">
            <User className="h-3.5 w-3.5" /> Cancelling after a rider accepts may incur a fee.
          </p>
          {ride.status === "TRIP_STARTED" ? (
            <span className="text-[12px] font-medium text-ink-400">Trip in progress — contact support to cancel</span>
          ) : (
            <CancelRideDialog
              bookingId={ride.id}
              fee={settings.cancellationFee}
              windowMinutes={settings.cancellationWindowMinutes}
              assigned={Boolean(ride.acceptedAt)}
            />
          )}
        </div>
      ) : null}

      {ride.history.length > 0 ? (
        <SectionCard title="Timeline" description="Every status change on this ride">
          <ul className="space-y-2">
            {ride.history.map((entry) => (
              <li key={entry.id} className="flex items-start gap-2.5 text-[12px]">
                <Bike className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-300" />
                <div>
                  <p className="font-medium text-ink-800">{entry.note ?? STATUS_META[entry.status].label}</p>
                  <p className="text-[10.5px] text-ink-400">{formatDateTime(entry.createdAt)} · {entry.actorRole ?? "SYSTEM"}</p>
                </div>
              </li>
            ))}
          </ul>
        </SectionCard>
      ) : null}
    </div>
  );
}
