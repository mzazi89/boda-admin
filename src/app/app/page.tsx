import Link from "next/link";
import { ArrowRight, Bike, Clock, CreditCard, MapPin, PlusCircle, Star, Wallet } from "lucide-react";

import { requireCustomer } from "@/lib/auth/session";
import { getCustomerStats, getActiveCustomerRide, listCustomerRides } from "@/lib/bookings/queries";
import { getSettings } from "@/lib/settings";
import { formatKES } from "@/lib/money";
import { formatDateTime, timeAgo } from "@/lib/utils";
import { PageHeader, SectionCard, StatCard, StatusPill, EmptyState, DataRow } from "@/components/app/primitives";
import { Button } from "@/components/ui/button";

export const metadata = { title: "Home" };

export default async function CustomerHome() {
  const session = await requireCustomer();
  const [stats, active, rides, settings] = await Promise.all([
    getCustomerStats(session.user.id),
    getActiveCustomerRide(session.user.id),
    listCustomerRides(session.user.id, { limit: 5 }),
    getSettings(),
  ]);

  const firstName = session.user.fullName.split(" ")[0];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Customer"
        title={`Karibu, ${firstName}`}
        description="Where are we going today? Type your pickup and destination — no map needed."
        actions={
          <Button asChild size="lg" variant="electric">
            <Link href="/app/book"><PlusCircle className="h-4 w-4" /> Book a boda</Link>
          </Button>
        }
      />

      {active ? (
        <Link
          href={`/app/rides/${active.id}`}
          className="group block overflow-hidden rounded-2xl border border-electric-200 bg-gradient-to-br from-electric-600 to-electric-700 p-5 text-white shadow-glow"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/60">Ride in progress</p>
              <p className="mt-1 font-display text-lg font-bold">{active.code}</p>
              <p className="mt-0.5 text-[12.5px] text-white/70">Tap to view live status and rider details</p>
            </div>
            <span className="inline-flex items-center gap-1 rounded-lg bg-white/15 px-2 py-1 text-[11px] font-semibold">
              <Clock className="h-3 w-3" /> Live
            </span>
          </div>
          <div className="mt-4 flex items-center justify-between">
            <span className="rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold">
              {active.status.replaceAll("_", " ")}
            </span>
            <span className="inline-flex items-center gap-1 text-[12.5px] font-semibold">
              Track <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
            </span>
          </div>
        </Link>
      ) : null}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Completed rides" value={stats.totalRides} icon={Bike} hint="All time" />
        <StatCard label="Total spent" value={formatKES(stats.spend)} icon={Wallet} hint="Cash + M-Pesa" />
        <StatCard label="Your rating" value={stats.ratingAvg ? `${Number(stats.ratingAvg).toFixed(1)} ★` : "—"} icon={Star} hint="From riders" />
        <StatCard label="Cancellations" value={stats.cancelled} icon={Clock} hint="All time" />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <SectionCard
          className="lg:col-span-2"
          title="Recent rides"
          description="Your last five bookings"
          action={<Button asChild variant="ghost" size="sm"><Link href="/app/rides">View all</Link></Button>}
          bodyClassName="p-0 sm:p-0"
        >
          {rides.length === 0 ? (
            <div className="p-4">
              <EmptyState
                icon={Bike}
                title="No rides yet"
                description="Book your first boda and it will show up here."
                action={<Button asChild size="sm"><Link href="/app/book">Book a ride</Link></Button>}
              />
            </div>
          ) : (
            <ul className="divide-y divide-ink-100">
              {rides.map((ride) => (
                <li key={ride.id}>
                  <Link href={`/app/rides/${ride.id}`} className="flex items-center gap-3 px-4 py-3.5 transition hover:bg-ink-50/60 sm:px-5">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-ink-100 text-ink-600">
                      <Bike className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-semibold text-ink-900">
                        {ride.pickupLocation} <span className="text-ink-300">→</span> {ride.destination}
                      </p>
                      <p className="mt-0.5 text-[11.5px] text-ink-400">
                        {ride.bookingCode} · {formatDateTime(ride.createdAt)}
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <span className="text-[13px] font-bold tabular text-ink-950">
                        {formatKES(ride.finalFare ?? ride.estimatedFare)}
                      </span>
                      <StatusPill status={ride.status} dot={false} />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>

        <div className="space-y-4">
          <SectionCard title="Fare guide" description="Current platform rates">
            <DataRow label="Base fare" value={formatKES(settings.baseFare)} />
            <DataRow label="Per km (when distance given)" value={formatKES(settings.perKmFare)} />
            <DataRow label="Minimum fare" value={formatKES(settings.minimumFare)} />
            <DataRow label="Cancellation fee" value={formatKES(settings.cancellationFee)} />
            <DataRow label="Payments" value={[settings.paymentMethods.mpesa && "M-Pesa", settings.paymentMethods.cash && "Cash"].filter(Boolean).join(" · ")} />
          </SectionCard>

          <SectionCard title="Need a hand?" description="We are one call away">
            <div className="space-y-2.5">
              <p className="flex items-center gap-2 text-[12.5px] text-ink-600">
                <MapPin className="h-3.5 w-3.5 text-electric-600" /> {settings.contactAddress ?? "Nairobi, Kenya"}
              </p>
              <p className="flex items-center gap-2 text-[12.5px] text-ink-600">
                <CreditCard className="h-3.5 w-3.5 text-electric-600" /> M-Pesa or cash, receipts every ride
              </p>
              <Button asChild variant="outline" className="w-full">
                <Link href="/app/support">Contact support</Link>
              </Button>
            </div>
          </SectionCard>
        </div>
      </div>
    </div>
  );
}
