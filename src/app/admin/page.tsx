import Link from "next/link";
import { Banknote, Bike, CalendarClock, CheckCircle2, Clock, Star, TrendingUp, Users, Wallet, XCircle } from "lucide-react";

import { requireStaff } from "@/lib/auth/session";
import { getOverview } from "@/lib/admin/queries";
import { PageHeader, SectionCard, StatCard } from "@/components/app/primitives";
import { BookingsChart, GrowthChart, RevenueChart, RiderPerformanceChart } from "@/components/admin/charts";
import { formatKES } from "@/lib/money";
import { Button } from "@/components/ui/button";

export const metadata = { title: "Overview" };

export default async function AdminOverview() {
  await requireStaff();
  const o = await getOverview();

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Operations"
        title="Platform overview"
        description="Live view of riders, bookings and money across the platform."
        actions={<Button asChild variant="electric" size="sm"><Link href="/admin/bookings?status=ACTIVE"><Clock className="h-4 w-4" /> Active bookings</Link></Button>}
      />

      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        <StatCard label="Total revenue" value={formatKES(o.revenue)} hint={`${o.completed} completed rides`} icon={TrendingUp} tone="dark" />
        <StatCard label="Platform earnings" value={formatKES(o.commission)} hint="Commission earned" icon={Wallet} tone="volt" />
        <StatCard label="Active bookings" value={o.activeBookings} hint="Searching, assigned or on trip" icon={CalendarClock} />
        <StatCard label="Pending withdrawals" value={formatKES(o.pendingWithdrawals)} hint={`${o.pendingWithdrawalCount} requests`} icon={Banknote} tone="amber" />
      </div>

      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        <StatCard label="Customers" value={o.customers} hint="Registered" icon={Users} href="/admin/customers" />
        <StatCard label="Riders" value={o.riders} hint={`${o.approvedRiders} approved`} icon={Bike} href="/admin/riders" />
        <StatCard label="Online now" value={o.onlineRiders} hint={`${o.pendingRiders} awaiting approval`} icon={CheckCircle2} href="/admin/riders?status=PENDING" />
        <StatCard label="Cancellations" value={o.cancelled} hint={`${o.openComplaints} open complaints`} icon={XCircle} href="/admin/complaints" />
      </div>

      <div className="grid gap-3 lg:grid-cols-3">
        <SectionCard className="lg:col-span-2" title="Daily bookings" description="Last 14 days (Africa/Nairobi)">
          <BookingsChart data={o.daily} />
        </SectionCard>
        <SectionCard title="Weekly / monthly revenue" description="Revenue vs platform commission">
          <RevenueChart data={o.monthly} />
        </SectionCard>
      </div>

      <div className="grid gap-3 lg:grid-cols-3">
        <SectionCard title="Rider performance" description="Top riders by completed trips">
          <RiderPerformanceChart data={o.topRiders.map((r) => ({ name: r.name.split(" ")[0], trips: r.trips }))} />
        </SectionCard>
        <SectionCard title="Customer growth" description="New customers per month">
          <GrowthChart data={o.growth} />
        </SectionCard>
        <SectionCard title="Top riders" description="Earnings and ratings">
          {o.topRiders.length === 0 ? (
            <p className="rounded-xl border border-dashed border-ink-200 bg-ink-50/40 px-4 py-6 text-center text-[11.5px] text-ink-500">
              No rider has completed a trip yet.
            </p>
          ) : null}
          <ul className="space-y-2">
            {o.topRiders.map((rider, index) => (
              <li key={rider.id} className="flex items-center gap-2.5">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-ink-100 text-[10px] font-bold text-ink-600">{index + 1}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[12.5px] font-semibold text-ink-900">{rider.name}</p>
                  <p className="text-[10.5px] text-ink-400">{rider.reg} · {rider.trips} trips</p>
                </div>
                <span className="text-right">
                  <span className="block text-[12px] font-bold tabular text-ink-950">{formatKES(rider.earnings)}</span>
                  <span className="flex items-center justify-end gap-0.5 text-[10.5px] text-amber-600"><Star className="h-2.5 w-2.5 fill-amber-400 text-amber-400" />{Number(rider.rating).toFixed(1)}</span>
                </span>
              </li>
            ))}
          </ul>
        </SectionCard>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <SectionCard title="Payment mix" description="Completed ride value by method">
          <div className="space-y-3">
            {[
              { label: "M-Pesa", value: o.mpesaRevenue, tone: "bg-volt-500" },
              { label: "Cash", value: o.cashRevenue, tone: "bg-electric-600" },
            ].map((item) => {
              const total = Number(o.mpesaRevenue) + Number(o.cashRevenue) || 1;
              const pct = Math.round((Number(item.value) / total) * 100);
              return (
                <div key={item.label}>
                  <div className="mb-1 flex justify-between text-[12px]">
                    <span className="font-medium text-ink-700">{item.label}</span>
                    <span className="tabular text-ink-500">{formatKES(item.value)} · {pct}%</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-ink-100">
                    <div className={`h-full ${item.tone}`} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
            <p className="pt-1 text-[11px] text-ink-400">Rider earnings: {formatKES(o.riderEarnings)}</p>
          </div>
        </SectionCard>
        <SectionCard title="Quick actions">
          <div className="grid grid-cols-2 gap-2">
            {[
              { href: "/admin/riders?status=PENDING", label: "Approve riders" },
              { href: "/admin/withdrawals", label: "Process payouts" },
              { href: "/admin/bookings?status=ACTIVE", label: "Monitor rides" },
              { href: "/admin/finance", label: "Financials" },
            ].map((item) => (
              <Button key={item.href} asChild variant="outline" size="sm" className="justify-start">
                <Link href={item.href}>{item.label}</Link>
              </Button>
            ))}
          </div>
        </SectionCard>
      </div>
    </div>
  );
}
