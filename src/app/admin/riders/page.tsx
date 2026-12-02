import Link from "next/link";
import { ChevronRight } from "lucide-react";

import { requirePermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions";
import { listRidersForAdmin } from "@/lib/admin/queries";
import { EmptyState, PageHeader } from "@/components/app/primitives";
import { RIDER_STATUS_META } from "@/lib/bookings/status";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { formatDate, cn } from "@/lib/utils";
import { formatKenyanPhone } from "@/lib/money";

export const metadata = { title: "Riders" };

const TABS = ["ALL", "PENDING", "APPROVED", "SUSPENDED", "REJECTED"];

export default async function AdminRidersPage({ searchParams }: { searchParams: Promise<{ status?: string; q?: string }> }) {
  await requirePermission(PERMISSIONS.RIDERS_VIEW);
  const { status = "ALL", q } = await searchParams;
  const riders = await listRidersForAdmin({ status, q });

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Fleet"
        title="Riders"
        description="Approve applications, verify documents and manage availability."
        actions={
          <form className="flex w-full max-w-xs gap-2" action="/admin/riders">
            <Input name="q" defaultValue={q} placeholder="Name, phone or plate" className="h-9" />
            <Button type="submit" size="sm">Search</Button>
          </form>
        }
      />

      <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1">
        {TABS.map((key) => (
          <Link key={key} href={`/admin/riders?status=${key}`} className={cn("shrink-0 rounded-full border px-3 py-1.5 text-[11.5px] font-semibold transition", status === key ? "border-ink-950 bg-ink-950 text-white" : "border-ink-200 bg-white text-ink-600")}>
            {key.toLowerCase()}
          </Link>
        ))}
      </div>

      {riders.length === 0 ? (
        <EmptyState title="No riders found" description="Try another filter." />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-ink-100 bg-white shadow-soft">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead>
                <tr className="border-b border-ink-100">
                  {["Rider", "Contact", "Motorcycle", "Trips", "Rating", "Status", ""].map((h) => (
                    <th key={h} className="px-4 py-2.5 text-left text-[10.5px] font-semibold uppercase tracking-[0.1em] text-ink-400">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {riders.map((rider) => {
                  const meta = RIDER_STATUS_META[rider.status];
                  return (
                    <tr key={rider.id} className="border-b border-ink-100/70 hover:bg-ink-50/50">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-ink-950">{rider.name}</p>
                        <p className="text-[10.5px] text-ink-400">Joined {formatDate(rider.createdAt)}</p>
                      </td>
                      <td className="px-4 py-3 text-[12px] text-ink-700">{formatKenyanPhone(rider.phone)}</td>
                      <td className="px-4 py-3">
                        <p className="text-[12px] font-medium text-ink-800">{rider.reg}</p>
                        <p className="text-[10.5px] text-ink-400">{rider.model ?? "—"}</p>
                      </td>
                      <td className="px-4 py-3 text-[12px] tabular text-ink-700">{rider.trips}</td>
                      <td className="px-4 py-3 text-[12px] tabular text-ink-700">{Number(rider.rating).toFixed(1)}</td>
                      <td className="px-4 py-3">
                        <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ring-inset", meta.tone)}>{meta.label}</span>
                      </td>
                      <td className="px-4 py-3"><Link href={`/admin/riders/${rider.id}`} className="text-ink-300 hover:text-electric-600"><ChevronRight className="h-4 w-4" /></Link></td>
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
