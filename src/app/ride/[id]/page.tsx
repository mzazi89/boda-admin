import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { Bike, MapPin, Navigation, Phone, Star } from "lucide-react";

import { db } from "@/lib/db";
import { rideOtp } from "@/lib/db/schema";
import { verifyGuestToken } from "@/lib/guest";
import { getRideDetail, listBookingQuotes } from "@/lib/bookings/queries";
import { getSettings } from "@/lib/settings";
import { readPickupCode } from "@/lib/bookings/engine";
import { STATUS_META, type BookingStatus } from "@/lib/bookings/status";
import { GuestAutoRefresh } from "@/components/customer/guest-refresh";
import { QuoteList } from "@/components/customer/quote-list";
import { SupportContacts } from "@/components/brand/support-contacts";
import { Logo } from "@/components/brand/logo";
import { UserAvatar } from "@/components/ui/misc";
import { formatKES, formatKenyanPhone } from "@/lib/money";
import { formatTime } from "@/lib/utils";

export const metadata = { title: "Your ride" };
export const dynamic = "force-dynamic";

const STEPS: BookingStatus[] = ["SEARCHING", "RIDER_ASSIGNED", "RIDER_ARRIVING", "RIDER_ARRIVED", "TRIP_STARTED", "TRIP_COMPLETED"];

export default async function GuestRidePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ k?: string }>;
}) {
  const { id } = await params;
  const { k } = await searchParams;
  if (!verifyGuestToken(id, k)) notFound();

  const ride = await getRideDetail(id);
  if (!ride) notFound();

  const [otp] = await db.select({ codeCipher: rideOtp.codeCipher }).from(rideOtp).where(eq(rideOtp.bookingId, id)).limit(1);
  const [quotes, settings] = await Promise.all([
    ride.status === "SEARCHING" ? listBookingQuotes(id) : Promise.resolve([]),
    getSettings(),
  ]);
  const code = readPickupCode(otp?.codeCipher);
  const stepIndex = STEPS.indexOf(ride.status);
  const showCode = ["RIDER_ASSIGNED", "RIDER_ARRIVING", "RIDER_ARRIVED"].includes(ride.status) && code;
  const cancelled = ride.status === "CANCELLED";

  return (
    <div className="min-h-dvh bg-ink-50">
      <GuestAutoRefresh />
      <header className="border-b border-ink-100 bg-white">
        <div className="mx-auto flex h-14 max-w-lg items-center justify-between px-4">
          <Logo />
          <span className="text-[11.5px] font-semibold text-ink-400">{ride.bookingCode}</span>
        </div>
      </header>

      <main className="mx-auto max-w-lg space-y-3 px-4 py-5">
        <div className="rounded-2xl border border-ink-100 bg-white p-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-400">
            {ride.status === "SEARCHING" ? "Looking for a rider" : STATUS_META[ride.status].label}
          </p>
          <p className="mt-1 text-[13px] leading-relaxed text-ink-600">
            {ride.status === "SEARCHING"
              ? "Nearby riders are being alerted. Keep this page open."
              : STATUS_META[ride.status].description}
          </p>
          {!cancelled && ride.status !== "TRIP_COMPLETED" ? (
            <div className="mt-3 flex items-center gap-1">
              {STEPS.slice(0, 5).map((step, index) => (
                <span
                  key={step}
                  className={`h-1.5 flex-1 rounded-full ${index <= stepIndex ? "bg-electric-600" : "bg-ink-100"}`}
                />
              ))}
            </div>
          ) : null}
        </div>

        {cancelled ? (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-[12.5px] text-red-800">
            Ride cancelled. {ride.cancellationReason ?? ""}
          </div>
        ) : null}

        {ride.status === "SEARCHING" ? <QuoteList quotes={quotes} token={k} /> : null}

        {showCode ? (
          <div className="rounded-2xl border border-electric-200 bg-electric-50 p-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-electric-700">Give this to the rider</p>
            <p className="mt-1 font-display text-4xl font-extrabold tracking-[0.35em] tabular text-electric-900">{code}</p>
          </div>
        ) : null}

        {ride.rider ? (
          <div className="rounded-2xl border border-ink-100 bg-white p-4">
            <div className="flex items-center gap-3">
              <UserAvatar name={ride.rider.fullName} src={ride.rider.avatarUrl} className="h-11 w-11" />
              <div className="min-w-0 flex-1">
                <p className="text-[13.5px] font-semibold text-ink-950">{ride.rider.fullName}</p>
                <p className="text-[11px] text-ink-500">{ride.rider.motorbikeRegNo}</p>
                <p className="flex items-center gap-1 text-[10.5px] text-amber-600">
                  <Star className="h-2.5 w-2.5 fill-amber-400 text-amber-400" />
                  {Number(ride.rider.ratingAvg ?? 5).toFixed(1)} · {ride.rider.completedTrips} trips
                </p>
              </div>
              <a href={`tel:${ride.rider.phone}`} className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-volt-500 px-3 text-[12.5px] font-semibold text-ink-950">
                <Phone className="h-3.5 w-3.5" /> Call
              </a>
            </div>
          </div>
        ) : null}

        <div className="space-y-2 rounded-2xl border border-ink-100 bg-white p-4">
          <div className="flex gap-2">
            <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-volt-600" />
            <p className="text-[12.5px] text-ink-800">{ride.pickupLocation}</p>
          </div>
          <div className="flex gap-2">
            <Navigation className="mt-0.5 h-3.5 w-3.5 shrink-0 text-electric-600" />
            <p className="text-[12.5px] text-ink-800">{ride.destination}</p>
          </div>
          <div className="flex items-center justify-between border-t border-ink-100 pt-2">
            <span className="text-[12px] text-ink-500">
              Fare · cash {Number(ride.cancellationFee) > 0 ? `(+${formatKES(ride.cancellationFee)} fee)` : ""}
            </span>
            <span className="font-display text-lg font-bold tabular text-ink-950">
              {formatKES(ride.finalFare ?? ride.agreedFare ?? ride.estimatedFare)}
            </span>
          </div>
          <p className="text-[10.5px] text-ink-400">Booked {formatTime(ride.createdAt)} EAT · keep this page open</p>
        </div>

        <div className="flex gap-2">
          <Link href="/book" className="flex-1 rounded-xl bg-ink-950 py-3 text-center text-[13px] font-semibold text-white">Book another</Link>
          <Link href="/register" className="flex-1 rounded-xl border border-ink-200 bg-white py-3 text-center text-[13px] font-semibold text-ink-900">Create account</Link>
        </div>
        <p className="flex items-center justify-center gap-1 text-[10.5px] text-ink-400">
          <Bike className="h-3 w-3" /> Save this link to check your ride later
        </p>
        <SupportContacts
          className="justify-center pb-6"
          phone={settings.supportPhone}
          whatsapp={settings.supportWhatsapp}
          email={settings.supportEmail}
          compact
        />
      </main>
    </div>
  );
}
