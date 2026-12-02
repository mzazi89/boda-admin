import { requireRider } from "@/lib/auth/session";
import { getRiderStats, listRiderWithdrawals } from "@/lib/bookings/queries";
import { PageHeader, SectionCard } from "@/components/app/primitives";
import { WithdrawForm } from "@/components/rider/forms";
import { WITHDRAWAL_STATUS_META } from "@/lib/bookings/status";
import { formatKES } from "@/lib/money";
import { formatDateTime } from "@/lib/utils";

export const metadata = { title: "Withdrawals" };

export default async function RiderWithdrawalsPage() {
  const session = await requireRider();
  const [stats, withdrawals] = await Promise.all([getRiderStats(session.user.id), listRiderWithdrawals(session.user.id, 30)]);

  return (
    <div className="space-y-4">
      <PageHeader eyebrow="Payouts" title="Withdrawals" description={`Available balance ${formatKES(stats.wallet?.availableBalance ?? "0")}`} />

      <SectionCard title="New request">
        <WithdrawForm available={stats.wallet?.availableBalance ?? "0"} phone={session.user.phone} />
      </SectionCard>

      <SectionCard title="History" bodyClassName="p-0 sm:p-0">
        {withdrawals.length === 0 ? (
          <p className="p-4 text-[12.5px] text-ink-500">No requests yet.</p>
        ) : (
          <ul className="divide-y divide-ink-100">
            {withdrawals.map((w) => {
              const meta = WITHDRAWAL_STATUS_META[w.status];
              return (
                <li key={w.id} className="px-4 py-3">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-[13px] font-semibold text-ink-900">{formatKES(w.amount)}</p>
                    <span className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold ring-1 ring-inset ${meta.tone}`}>{meta.label}</span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-ink-400">
                    {w.reference} · {formatDateTime(w.requestedAt)} · {w.destinationPhone}
                  </p>
                  {w.rejectionReason ? <p className="mt-1 text-[11px] text-red-600">{w.rejectionReason}</p> : null}
                </li>
              );
            })}
          </ul>
        )}
      </SectionCard>
    </div>
  );
}
