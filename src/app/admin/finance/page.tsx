import { requirePermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions";
import { getFinanceSummary } from "@/lib/admin/queries";
import { DataRow, PageHeader, SectionCard, StatCard } from "@/components/app/primitives";
import { PAYMENT_STATUS_META } from "@/lib/bookings/status";
import { formatKES } from "@/lib/money";
import { formatDateTime, cn } from "@/lib/utils";
import { Banknote, Landmark, TrendingUp, Wallet } from "lucide-react";
import { SettleCommissionButton } from "@/components/admin/finance-controls";

export const metadata = { title: "Financials" };

export default async function AdminFinancePage() {
  await requirePermission(PERMISSIONS.FINANCE_VIEW);
  const f = await getFinanceSummary();

  return (
    <div className="space-y-4">
      <PageHeader eyebrow="Finance" title="Financial management" description="Revenue, commission, payouts and settlement status across the platform." />

      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        <StatCard label="Revenue this month" value={formatKES(f.monthRevenue)} hint="Completed rides" icon={TrendingUp} tone="dark" />
        <StatCard label="Commission this month" value={formatKES(f.monthCommission)} hint="Platform earnings" icon={Wallet} tone="volt" />
        <StatCard label="Withdrawals paid" value={formatKES(f.withdrawalsPaid)} hint="All time" icon={Banknote} />
        <StatCard label="Commission due" value={formatKES(f.commissionDue)} hint="Unpaid, from cash rides" icon={Landmark} tone="amber" />
      </div>

      <SectionCard title="Commission to collect" description="1% of each cash ride · riders blocked at the configured cap" bodyClassName="p-0 sm:p-0">
        {f.commissionDebtors.length === 0 ? (
          <p className="px-4 py-4 text-[12.5px] text-ink-500">No outstanding commission.</p>
        ) : (
          <ul className="divide-y divide-ink-100">
            {f.commissionDebtors.map((debtor) => (
              <li key={debtor.riderId} className="flex items-center gap-3 px-4 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="text-[12.5px] font-semibold text-ink-900">{debtor.riderName}</p>
                  <p className="text-[10.5px] text-ink-400">{debtor.phone}</p>
                </div>
                <span className="text-[12.5px] font-bold tabular text-amber-700">{formatKES(debtor.outstanding)}</span>
                <SettleCommissionButton riderId={debtor.riderId} outstanding={formatKES(debtor.outstanding)} />
              </li>
            ))}
          </ul>
        )}
      </SectionCard>

      <div className="grid gap-3 lg:grid-cols-3">
        <SectionCard title="Settlement breakdown">
          <DataRow label="M-Pesa collected" value={formatKES(f.mpesaPaid)} />
          <DataRow label="Cash collected" value={formatKES(f.cashPaid)} />
          <DataRow label="Refunded" value={formatKES(f.refunded)} />
          <DataRow label="Failed payments" value={f.failed} />
          <DataRow label="Unpaid commission (cash rides)" value={formatKES(f.outstanding)} />
          <DataRow label="Pending withdrawals" value={formatKES(f.withdrawalsPending)} />
        </SectionCard>

        <SectionCard className="lg:col-span-2" title="Recent payments" bodyClassName="p-0 sm:p-0">
          <ul className="divide-y divide-ink-100">
            {f.recentPayments.map((payment) => {
              const meta = PAYMENT_STATUS_META[payment.status];
              return (
                <li key={payment.id} className="flex items-center gap-3 px-4 py-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="text-[12px] font-medium text-ink-900">{payment.code} · {payment.method}</p>
                    <p className="text-[10.5px] text-ink-400">{payment.receipt ?? "—"} · {formatDateTime(payment.createdAt)}</p>
                  </div>
                  <span className="text-[12px] font-semibold tabular text-ink-950">{formatKES(payment.amount)}</span>
                  <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ring-inset", meta.tone)}>{meta.label}</span>
                </li>
              );
            })}
            {f.recentPayments.length === 0 ? <li className="px-4 py-4 text-[12px] text-ink-500">No payments yet.</li> : null}
          </ul>
        </SectionCard>
      </div>
    </div>
  );
}
