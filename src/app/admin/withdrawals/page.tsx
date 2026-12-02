import { requirePermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions";
import { listWithdrawalsForAdmin } from "@/lib/admin/queries";
import { decideWithdrawalAction } from "@/actions/admin.actions";
import { ActionForm } from "@/components/admin/action-form";
import { EmptyState, PageHeader } from "@/components/app/primitives";
import { WITHDRAWAL_STATUS_META } from "@/lib/bookings/status";
import { formatKES, formatKenyanPhone } from "@/lib/money";
import { formatDateTime, cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";

export const metadata = { title: "Withdrawals" };

export default async function AdminWithdrawalsPage() {
  await requirePermission(PERMISSIONS.RIDERS_WITHDRAWALS);
  const rows = await listWithdrawalsForAdmin();

  return (
    <div className="space-y-4">
      <PageHeader eyebrow="Payouts" title="Withdrawal requests" description="Approve, reject or mark payouts as sent. Rejections return funds to the rider balance." />
      {rows.length === 0 ? (
        <EmptyState title="No withdrawal requests" description="Rider payout requests will appear here." />
      ) : (
        <div className="space-y-2">
          {rows.map((row) => {
            const meta = WITHDRAWAL_STATUS_META[row.status];
            return (
              <div key={row.id} className="rounded-2xl border border-ink-100 bg-white p-4 shadow-soft">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-[14px] font-bold tabular text-ink-950">{formatKES(row.amount)}</p>
                    <p className="text-[11.5px] text-ink-500">{row.riderName} · {formatKenyanPhone(row.phone)}</p>
                    <p className="text-[10.5px] text-ink-400">{row.reference} · {formatDateTime(row.requestedAt)}</p>
                  </div>
                  <span className={cn("rounded-full px-2 py-0.5 text-[10.5px] font-semibold ring-1 ring-inset", meta.tone)}>{meta.label}</span>
                </div>
                {row.status !== "PAID" && row.status !== "REJECTED" ? (
                  <div className="mt-3 flex flex-wrap items-start gap-3 border-t border-ink-100 pt-3">
                    {row.status === "PENDING" ? (
                      <ActionForm action={decideWithdrawalAction} label="Approve" variant="electric">
                        <input type="hidden" name="withdrawalId" value={row.id} />
                        <input type="hidden" name="decision" value="APPROVED" />
                      </ActionForm>
                    ) : (
                      <ActionForm action={decideWithdrawalAction} label="Mark paid" variant="volt" className="space-y-2">
                        <input type="hidden" name="withdrawalId" value={row.id} />
                        <input type="hidden" name="decision" value="PAID" />
                        <Input name="reference" placeholder="M-Pesa payout ref" className="h-8 w-44" />
                      </ActionForm>
                    )}
                    <ActionForm action={decideWithdrawalAction} label="Reject" variant="outline" className="space-y-2">
                      <input type="hidden" name="withdrawalId" value={row.id} />
                      <input type="hidden" name="decision" value="REJECTED" />
                      <Input name="reason" placeholder="Reason" className="h-8 w-44" />
                    </ActionForm>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
