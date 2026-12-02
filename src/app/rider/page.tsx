import Link from "next/link";
import { ArrowRight, Bike, CheckCircle2, Clock, Star, TrendingUp, Wallet } from "lucide-react";

import { requireRider } from "@/lib/auth/session";
import { getActiveRiderRide, getRiderProfileBundle, getRiderStats, listRiderRides } from "@/lib/bookings/queries";
import { availableOffers } from "@/lib/bookings/engine";
import { AvailabilityToggle, OfferCard } from "@/components/rider/controls";
import { EmptyState, PageHeader, SectionCard, StatCard, StatusPill } from "@/components/app/primitives";
import { Button } from "@/components/ui/button";
import { formatKES } from "@/lib/money";
import { formatDateTime } from "@/lib/utils";
import type { BookingStatus } from "@/lib/bookings/status";

export const metadata = { title: "Rider dashboard" };

export default async function RiderDashboard() {
  const session = await requireRider();
  const [stats, profile, offers, active, recent] = await Promise.all([
    getRiderStats(session.user.id),
    getRiderProfileBundle(session.user.id),
    availableOffers(session.user.id),
    getActiveRiderRide(session.user.id),
    listRiderRides(session.user.id, { limit: 5 }),
  ]);

  const online = profile?.availability === "ONLINE";

  return (
    <div className="space-y-4">
      <PageHeader eyebrow="Rider" title={`Karibu, ${session.user.fullName.split(" ")[0]}`} description={`${profile?.motorbikeRegNo} · rated ${Number(profile?.ratingAvg ?? 5).toFixed(1)} by ${profile?.ratingCount ?? 0} customers`} />

      <AvailabilityToggle online={online} />

      {active ? (
        <Link href={`/rider/rides/${active.id}`} className="block rounded-2xl border border-volt-300 bg-volt-50 p-4">
          <p className="text-[10.5px] font-semibold uppercase tracking-wider text-volt-800">Active ride</p>
          <p className="mt-0.5 font-display text-lg font-bold text-ink-950">{active.code}</p>
          <p className="text-[12px] text-ink-600">{(active.status as string).replaceAll("_", " ").toLowerCase()} — tap to manage</p>
        </Link>
      ) : null}

      <div className="grid grid-cols-2 gap-2.5">
        <StatCard label="Today" value={formatKES(stats.todayEarnings)} hint={`${stats.todayTrips} trips`} icon={TrendingUp} tone="dark" />
        <StatCard label="This week" value={formatKES(stats.weekEarnings)} hint="Net earnings" icon={Clock} />
        <StatCard label="This month" value={formatKES(stats.monthEarnings)} hint="Net earnings" icon={Star} />
        <StatCard label="Wallet" value={formatKES(stats.wallet?.availableBalance ?? "0")} hint="Available to withdraw" icon={Wallet} tone="volt" />
      </div>

      <SectionCard
        title={`Requests${offers.length ? ` · ${offers.length}` : ""}`}
        description={online ? "Accept fast — first rider wins the ride." : "Go online to receive requests."}
        action={<Button asChild size="sm" variant="ghost"><Link href="/rider/requests">View all <ArrowRight className="h-3.5 w-3.5" /></Link></Button>}
      >
        {offers.length === 0 ? (
          <EmptyState icon={Bike} title={online ? "No requests right now" : "You are offline"} description={online ? "New requests appear here automatically." : "Flip the switch above to start receiving rides."} />
        ) : (
          <div className="space-y-3">
            {offers.slice(0, 2).map((offer) => <OfferCard key={offer.bookingId} offer={offer} />)}
          </div>
        )}
      </SectionCard>

      <SectionCard title="Recent trips" action={<Button asChild size="sm" variant="ghost"><Link href="/rider/rides">All</Link></Button>} bodyClassName="p-0 sm:p-0">
        {recent.length === 0 ? (
          <p className="p-4 text-[12.5px] text-ink-500">Completed trips will show here.</p>
        ) : (
          <ul className="divide-y divide-ink-100">
            {recent.map((ride) => (
              <li key={ride.id}>
                <Link href={`/rider/rides/${ride.id}`} className="flex items-center gap-3 px-4 py-3 transition hover:bg-ink-50/60">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-volt-600" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[12.5px] font-semibold text-ink-900">{ride.pickupLocation} → {ride.destination}</p>
                    <p className="text-[11px] text-ink-400">{formatDateTime(ride.createdAt)}</p>
                  </div>
                  <span className="text-[12.5px] font-bold tabular text-ink-950">{formatKES(ride.riderEarnings ?? "0")}</span>
                  <StatusPill status={ride.status as BookingStatus} dot={false} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </SectionCard>
    </div>
  );
}
