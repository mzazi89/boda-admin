import { desc, eq } from "drizzle-orm";
import { Receipt } from "lucide-react";

import { db } from "@/lib/db";
import { bookings, payments, transactions } from "@/lib/db/schema";
import { requireCustomer } from "@/lib/auth/session";
import { EmptyState, PageHeader, SectionCard } from "@/components/app/primitives";
import { PAYMENT_STATUS_META } from "@/lib/bookings/status";
import { formatKES } from "@/lib/money";
import { formatDateTime, cn } from "@/lib/utils";

export const metadata = { title: "Payments" };

export default async function CustomerPaymentsPage() {
  const session = await requireCustomer();

  const rows = await db
    .select({
      id: payments.id,
      status: payments.status,
      method: payments.method,
      amount: payments.amount,
      receipt: payments.mpesaReceipt,
      paidAt: payments.paidAt,
      createdAt: payments.createdAt,
      code: bookings.bookingCode,
      bookingId: bookings.id,
    })
    .from(payments)
    .innerJoin(bookings, eq(bookings.id, payments.bookingId))
    .where(eq(bookings.customerId, session.user.id))
    .orderBy(desc(payments.createdAt))
    .limit(40);

  const ledger = await db
    .select()
    .from(transactions)
    .where(eq(transactions.userId, session.user.id))
    .orderBy(desc(transactions.createdAt))
    .limit(20);

  const paid = rows.filter((r) => r.status === "PAID").reduce((sum, r) => sum + Number(r.amount), 0);

  return (
    <div className="space-y-4">
      <PageHeader eyebrow="Money" title="Payments & receipts" description={`${formatKES(paid)} settled across ${rows.length} payment records.`} />

      <SectionCard title="Receipts" bodyClassName="p-0 sm:p-0">
        {rows.length === 0 ? (
          <div className="p-4"><EmptyState icon={Receipt} title="No payments yet" description="Receipts appear after your first completed ride." /></div>
        ) : (
          <ul className="divide-y divide-ink-100">
            {rows.map((row) => {
              const meta = PAYMENT_STATUS_META[row.status];
              return (
                <li key={row.id} className="flex items-center gap-3 px-4 py-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-ink-100 text-ink-500"><Receipt className="h-4 w-4" /></span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[12.5px] font-semibold text-ink-900">{row.code} · {formatKES(row.amount)}</p>
                    <p className="text-[11px] text-ink-400">{row.method} · {row.receipt ?? "no receipt"} · {formatDateTime(row.paidAt ?? row.createdAt)}</p>
                  </div>
                  <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ring-inset", meta.tone)}>{meta.label}</span>
                </li>
              );
            })}
          </ul>
        )}
      </SectionCard>

      <SectionCard title="Account ledger" bodyClassName="p-0 sm:p-0">
        {ledger.length === 0 ? (
          <p className="p-4 text-[12.5px] text-ink-500">No ledger entries yet.</p>
        ) : (
          <ul className="divide-y divide-ink-100">
            {ledger.map((tx) => (
              <li key={tx.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
                <div className="min-w-0">
                  <p className="truncate text-[12px] font-medium text-ink-900">{tx.description}</p>
                  <p className="text-[10.5px] text-ink-400">{formatDateTime(tx.createdAt)}</p>
                </div>
                <span className={cn("text-[12.5px] font-bold tabular", tx.direction === "CREDIT" ? "text-volt-700" : "text-ink-900")}>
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
