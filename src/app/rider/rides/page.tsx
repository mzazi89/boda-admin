import Link from "next/link";
import { ChevronRight } from "lucide-react";

import { requireRider } from "@/lib/auth/session";
import { listRiderRides } from "@/lib/bookings/queries";
import { EmptyState, PageHeader, StatusPill } from "@/components/app/primitives";
import { formatKES } from "@/lib/money";
import { formatDateTime } from "@/lib/utils";
import type { BookingStatus } from "@/lib/bookings/status";

export const metadata = { title: "My trips" };

export default async function RiderTripsPage() {
  const session = await requireRider();
  const rides = await listRiderRides(session.user.id, { limit: 100 });

  return (
    <div className="space-y-4">
      <PageHeader eyebrow="History" title="My trips" description={`${rides.length} bookings assigned to you.`} />
      {rides.length === 0 ? (
        <EmptyState title="No trips yet" description="Accepted rides will appear here." />
      ) : (
        <ul className="divide-y divide-ink-100 overflow-hidden rounded-2xl border border-ink-100 bg-white shadow-soft">
          {rides.map((ride) => (
            <li key={ride.id}>
              <Link href={`/rider/rides/${ride.id}`} className="flex items-center gap-3 px-4 py-3.5 transition hover:bg-ink-50/60">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-semibold text-ink-950">{ride.pickupLocation} → {ride.destination}</p>
                  <p className="mt-0.5 text-[11px] text-ink-400">{ride.bookingCode} · {formatDateTime(ride.createdAt)} · {ride.customerName}</p>
                  <div className="mt-1"><StatusPill status={ride.status as BookingStatus} dot={false} /></div>
                </div>
                <span className="text-[13px] font-bold tabular text-ink-950">{formatKES(ride.riderEarnings ?? ride.estimatedFare)}</span>
                <ChevronRight className="h-4 w-4 text-ink-300" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
