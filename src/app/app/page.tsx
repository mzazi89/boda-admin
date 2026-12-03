import Link from "next/link";
import { ArrowRight, Bike, PlusCircle } from "lucide-react";

import { requireCustomer } from "@/lib/auth/session";
import { getCustomerStats, getActiveCustomerRide, listCustomerRides } from "@/lib/bookings/queries";
import { StatusPill, EmptyState } from "@/components/app/primitives";
import { Button } from "@/components/ui/button";
import { formatKES } from "@/lib/money";
import { formatDateTime } from "@/lib/utils";

export const metadata = { title: "Home" };

export default async function CustomerHome() {
  const session = await requireCustomer();
  const [stats, active, rides] = await Promise.all([
    getCustomerStats(session.user.id),
    getActiveCustomerRide(session.user.id),
    listCustomerRides(session.user.id, { limit: 3 }),
  ]);

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <div>
        <h1 className="font-display text-2xl font-extrabold tracking-tight text-ink-950">
          {session.user.fullName.split(" ")[0]}
        </h1>
        <p className="text-[13px] text-ink-500">{stats.totalRides} rides · {formatKES(stats.spend)} spent</p>
      </div>

      {active ? (
        <Link href={`/app/rides/${active.id}`} className="flex items-center justify-between rounded-2xl bg-electric-600 p-4 text-white">
          <div>
            <p className="text-[10.5px] font-semibold uppercase tracking-wider text-white/60">Ride in progress</p>
            <p className="font-display text-lg font-bold">{active.code}</p>
          </div>
          <ArrowRight className="h-5 w-5" />
        </Link>
      ) : (
        <Button asChild size="xl" variant="electric" className="w-full">
          <Link href="/app/book"><PlusCircle className="h-5 w-5" /> Book a boda</Link>
        </Button>
      )}

      <section className="overflow-hidden rounded-2xl border border-ink-100 bg-white shadow-soft">
        <div className="flex items-center justify-between border-b border-ink-100 px-4 py-2.5">
          <h2 className="text-[13px] font-semibold text-ink-950">Recent</h2>
          <Link href="/app/rides" className="text-[12px] font-semibold text-electric-600">All rides</Link>
        </div>
        {rides.length === 0 ? (
          <div className="p-4"><EmptyState icon={Bike} title="No rides yet" /></div>
        ) : (
          <ul className="divide-y divide-ink-100">
            {rides.map((ride) => (
              <li key={ride.id}>
                <Link href={`/app/rides/${ride.id}`} className="flex items-center gap-3 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[12.5px] font-medium text-ink-900">{ride.destination}</p>
                    <p className="text-[10.5px] text-ink-400">{formatDateTime(ride.createdAt)}</p>
                  </div>
                  <span className="text-[12.5px] font-bold tabular text-ink-950">{formatKES(ride.finalFare ?? ride.agreedFare ?? ride.estimatedFare)}</span>
                  <StatusPill status={ride.status} dot={false} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="flex justify-center gap-4 text-[12px] font-semibold text-ink-500">
        <Link href="/app/payments">Payments</Link>
        <Link href="/app/support">Support</Link>
        <Link href="/app/profile">Profile</Link>
      </div>
    </div>
  );
}
