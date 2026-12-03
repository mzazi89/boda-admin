import Link from "next/link";
import { Bike, ChevronRight } from "lucide-react";

import { requireCustomer } from "@/lib/auth/session";
import { listCustomerRides } from "@/lib/bookings/queries";
import { EmptyState, PageHeader, StatusPill } from "@/components/app/primitives";
import { Button } from "@/components/ui/button";
import { formatKES, RIDE_TYPE_LABEL } from "@/lib/money";
import { formatDateTime } from "@/lib/utils";
import { BOOKING_STATUSES, type BookingStatus } from "@/lib/bookings/status";
import { cn } from "@/lib/utils";

export const metadata = { title: "My rides" };

const FILTERS: Array<{ key: string; label: string }> = [
  { key: "ALL", label: "All" },
  { key: "ACTIVE", label: "Active" },
  { key: "TRIP_COMPLETED", label: "Completed" },
  { key: "CANCELLED", label: "Cancelled" },
];

export default async function RidesPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const session = await requireCustomer();
  const { status } = await searchParams;
  const filter = FILTERS.some((f) => f.key === status) ? status! : "ALL";

  const rides = await listCustomerRides(session.user.id, {
    status: filter === "ACTIVE" ? "SEARCHING" : filter === "ALL" ? "ALL" : (filter as BookingStatus),
    limit: 100,
  });

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="History"
        title="My rides"
        description="Every booking, its status and what you paid."
        actions={<Button asChild variant="electric"><Link href="/app/book">New ride</Link></Button>}
      />

      <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
        {FILTERS.map((item) => (
          <Link
            key={item.key}
            href={item.key === "ALL" ? "/app/rides" : `/app/rides?status=${item.key}`}
            className={cn(
              "shrink-0 rounded-full border px-3.5 py-1.5 text-[12px] font-semibold transition",
              filter === item.key
                ? "border-ink-950 bg-ink-950 text-white"
                : "border-ink-200 bg-white text-ink-600 hover:border-ink-300",
            )}
          >
            {item.label}
          </Link>
        ))}
      </div>

      {rides.length === 0 ? (
        <EmptyState
          icon={Bike}
          title="No rides here yet"
          description="When you book a boda, it will appear in this list with live status."
          action={<Button asChild size="sm"><Link href="/app/book">Book your first ride</Link></Button>}
        />
      ) : (
        <ul className="divide-y divide-ink-100 overflow-hidden rounded-2xl border border-ink-100 bg-white shadow-soft">
          {rides.map((ride) => (
            <li key={ride.id}>
              <Link href={`/app/rides/${ride.id}`} className="flex items-center gap-3 px-4 py-4 transition hover:bg-ink-50/60">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-ink-100 text-ink-600">
                  <Bike className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13.5px] font-semibold text-ink-950">
                    {ride.pickupLocation} <span className="text-ink-300">→</span> {ride.destination}
                  </p>
                  <p className="mt-0.5 text-[11.5px] text-ink-400">
                    {ride.bookingCode} · {formatDateTime(ride.createdAt)} · {RIDE_TYPE_LABEL[ride.rideType as keyof typeof RIDE_TYPE_LABEL] ?? ride.rideType}
                  </p>
                  <div className="mt-1.5"><StatusPill status={ride.status as BookingStatus} dot={false} /></div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-right text-[13px] font-bold tabular text-ink-950">
                    {formatKES(ride.finalFare ?? ride.agreedFare ?? ride.estimatedFare)}
                  </span>
                  <ChevronRight className="h-4 w-4 text-ink-300" />
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
