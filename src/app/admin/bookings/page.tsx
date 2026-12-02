import Link from "next/link";
import { ChevronRight } from "lucide-react";

import { requirePermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions";
import { listBookingsForAdmin } from "@/lib/admin/queries";
import { EmptyState, PageHeader, StatusPill } from "@/components/app/primitives";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { formatKES } from "@/lib/money";
import { formatDateTime, cn } from "@/lib/utils";
import { PAYMENT_STATUS_META, type BookingStatus } from "@/lib/bookings/status";

export const metadata = { title: "Bookings" };

const FILTERS = ["ALL", "ACTIVE", "SEARCHING", "TRIP_STARTED", "TRIP_COMPLETED", "CANCELLED"];

export default async function AdminBookingsPage({ searchParams }: { searchParams: Promise<{ status?: string; q?: string }> }) {
  await requirePermission(PERMISSIONS.BOOKINGS_VIEW);
  const { status = "ALL", q } = await searchParams;
  const rows = await listBookingsForAdmin({ status, q, limit: 80 });

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Dispatch"
        title="Bookings"
        description="Every ride request with pickup, destination, rider and payment status."
        actions={
          <form className="flex w-full max-w-xs gap-2" action="/admin/bookings">
            <Input name="q" defaultValue={q} placeholder="Search code or location" className="h-9" />
            <Button type="submit" size="sm">Search</Button>
          </form>
        }
      />

      <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1">
        {FILTERS.map((key) => (
          <Link
            key={key}
            href={`/admin/bookings?status=${key}${q ? `&q=${q}` : ""}`}
            className={cn(
              "shrink-0 rounded-full border px-3 py-1.5 text-[11.5px] font-semibold transition",
              status === key ? "border-ink-950 bg-ink-950 text-white" : "border-ink-200 bg-white text-ink-600 hover:border-ink-300",
            )}
          >
            {key.replaceAll("_", " ").toLowerCase()}
          </Link>
        ))}
      </div>

      {rows.length === 0 ? (
        <EmptyState title="No bookings match" description="Try a different filter or search term." />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-ink-100 bg-white shadow-soft">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-sm">
              <thead>
                <tr className="border-b border-ink-100">
                  {["Booking", "Customer", "Rider", "Fare", "Payment", "Status", ""].map((h) => (
                    <th key={h} className="px-4 py-2.5 text-left text-[10.5px] font-semibold uppercase tracking-[0.1em] text-ink-400">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const pay = row.paymentStatus ? PAYMENT_STATUS_META[row.paymentStatus] : null;
                  return (
                    <tr key={row.id} className="border-b border-ink-100/70 hover:bg-ink-50/50">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-ink-950">{row.code}</p>
                        <p className="text-[10.5px] text-ink-400">{formatDateTime(row.createdAt)}</p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-[12px] font-medium text-ink-800">{row.customerName}</p>
                        <p className="max-w-[220px] truncate text-[10.5px] text-ink-400">{row.pickup}</p>
                      </td>
                      <td className="px-4 py-3 text-[12px] text-ink-700">{row.riderName ?? "—"}</td>
                      <td className="px-4 py-3 text-[12.5px] font-bold tabular text-ink-950">{formatKES(row.fare ?? row.estimated)}</td>
                      <td className="px-4 py-3">
                        <span className="text-[11.5px] text-ink-600">{row.method}</span>
                        {pay ? <span className={cn("ml-1.5 rounded-full px-1.5 py-0.5 text-[9.5px] font-semibold ring-1 ring-inset", pay.tone)}>{pay.label}</span> : null}
                      </td>
                      <td className="px-4 py-3"><StatusPill status={row.status as BookingStatus} dot={false} /></td>
                      <td className="px-4 py-3"><Link href={`/admin/bookings/${row.id}`} className="text-ink-300 hover:text-electric-600"><ChevronRight className="h-4 w-4" /></Link></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
