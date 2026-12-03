import { requireRider } from "@/lib/auth/session";
import { getRiderStats, listRiderTransactions, listRiderWithdrawals } from "@/lib/bookings/queries";
import { getSettings } from "@/lib/settings";
import { DataRow, PageHeader, SectionCard, StatCard } from "@/components/app/primitives";
import { PayCommission } from "@/components/rider/pay-commission";
import { WithdrawForm } from "@/components/rider/forms";
import { WITHDRAWAL_STATUS_META } from "@/lib/bookings/status";
import { formatKES } from "@/lib/money";
import { formatDateTime } from "@/lib/utils";
import { Banknote, TrendingUp, Wallet } from "lucide-react";

export const metadata = { title: "Earnings" };

export default async function RiderEarningsPage() {
  const session = await requireRider();
  const [stats, transactions, withdrawals, settings] = await Promise.all([
    getRiderStats(session.user.id),
    listRiderTransactions(session.user.id, 25),
    listRiderWithdrawals(session.user.id, 8),
    getSettings(),
  ]);

  return (
    <div className="space-y-4">
      <PageHeader eyebrow="Money" title="Earnings" description={`${Number(settings.commissionValue)}% commission per ride · cash rides leave a small balance owed.`} />

      <div className="grid grid-cols-2 gap-2.5">
        <StatCard label="Today" value={formatKES(stats.todayEarnings)} hint={`${stats.todayTrips} trips`} icon={TrendingUp} tone="dark" />
        <StatCard label="This week" value={formatKES(stats.weekEarnings)} hint="Net" icon={Wallet} />
        <StatCard label="This month" value={formatKES(stats.monthEarnings)} hint="Net" icon={Banknote} tone="volt" />
        <StatCard label="Lifetime" value={formatKES(stats.wallet?.lifetimeEarnings ?? "0")} hint={`${stats.totalTrips} trips`} icon={Wallet} />
      </div>

      <SectionCard
        title="Balance"
        description={`Cash fares are paid to you directly · in-app M-Pesa fares appear here`}
      >
        <DataRow label="Available to withdraw" value={formatKES(stats.wallet?.availableBalance ?? "0")} />
        <DataRow label="Pending withdrawal" value={formatKES(stats.wallet?.pendingWithdrawal ?? "0")} />
        <DataRow label="Unpaid commission" value={formatKES(stats.wallet?.outstandingCommission ?? "0")} />
        <DataRow label="Commission charged (all time)" value={formatKES(stats.commission)} />
        <div className="mt-3 border-t border-ink-100 pt-3">
          <WithdrawForm available={stats.wallet?.availableBalance ?? "0"} phone={session.user.phone} />
        </div>
      </SectionCard>

      <SectionCard title="Pay commission" description="Clear your unpaid balance with M-Pesa">
        <PayCommission outstanding={stats.wallet?.outstandingCommission ?? "0"} phone={session.user.phone} />
      </SectionCard>

      <SectionCard title="Withdrawal requests" bodyClassName="p-0 sm:p-0">
        {withdrawals.length === 0 ? (
          <p className="p-4 text-[12.5px] text-ink-500">No withdrawals yet.</p>
        ) : (
          <ul className="divide-y divide-ink-100">
            {withdrawals.map((w) => {
              const meta = WITHDRAWAL_STATUS_META[w.status];
              return (
                <li key={w.id} className="flex items-center justify-between gap-3 px-4 py-3">
                  <div>
                    <p className="text-[12.5px] font-semibold text-ink-900">{formatKES(w.amount)} <span className="font-normal text-ink-400">· {w.reference}</span></p>
                    <p className="text-[11px] text-ink-400">{formatDateTime(w.requestedAt)}</p>
                  </div>
                  <span className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold ring-1 ring-inset ${meta.tone}`}>{meta.label}</span>
                </li>
              );
            })}
          </ul>
        )}
      </SectionCard>

      <SectionCard title="Transactions" bodyClassName="p-0 sm:p-0">
        {transactions.length === 0 ? (
          <p className="p-4 text-[12.5px] text-ink-500">No transactions yet.</p>
        ) : (
          <ul className="divide-y divide-ink-100">
            {transactions.map((tx) => (
              <li key={tx.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
                <div className="min-w-0">
                  <p className="truncate text-[12px] font-medium text-ink-900">{tx.description}</p>
                  <p className="text-[10.5px] text-ink-400">{formatDateTime(tx.createdAt)} · {tx.type.replaceAll("_", " ").toLowerCase()}</p>
                </div>
                <span className={`shrink-0 text-[12.5px] font-bold tabular ${tx.direction === "CREDIT" ? "text-volt-700" : "text-red-600"}`}>
                  {tx.direction === "CREDIT" ? "+" : "−"}{formatKES(tx.amount)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </SectionCard>
    </div>
  );
}
