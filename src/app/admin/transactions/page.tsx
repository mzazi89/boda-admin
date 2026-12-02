import { requirePermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions";
import { listLedgerForAdmin } from "@/lib/admin/queries";
import { EmptyState, PageHeader } from "@/components/app/primitives";
import { formatKES } from "@/lib/money";
import { formatDateTime } from "@/lib/utils";

export const metadata = { title: "Ledger" };

export default async function AdminLedgerPage() {
  await requirePermission(PERMISSIONS.FINANCE_VIEW);
  const rows = await listLedgerForAdmin(80);

  return (
    <div className="space-y-4">
      <PageHeader eyebrow="Finance" title="Transaction ledger" description="Append-only record of every money movement." />
      {rows.length === 0 ? (
        <EmptyState title="No transactions" description="Ledger entries appear after the first completed ride." />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-ink-100 bg-white shadow-soft">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className="border-b border-ink-100">
                  {["User", "Type", "Amount", "Description", "When"].map((h) => (
                    <th key={h} className="px-4 py-2.5 text-left text-[10.5px] font-semibold uppercase tracking-[0.1em] text-ink-400">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id} className="border-b border-ink-100/70">
                    <td className="px-4 py-2.5 text-[12px] text-ink-800">{row.userName}</td>
                    <td className="px-4 py-2.5 text-[11.5px] text-ink-500">{row.type.replaceAll("_", " ").toLowerCase()}</td>
                    <td className={`px-4 py-2.5 text-[12px] font-semibold tabular ${row.direction === "CREDIT" ? "text-volt-700" : "text-red-600"}`}>{row.direction === "CREDIT" ? "+" : "−"}{formatKES(row.amount)}</td>
                    <td className="px-4 py-2.5 text-[11.5px] text-ink-600">{row.description}</td>
                    <td className="px-4 py-2.5 text-[10.5px] text-ink-400">{formatDateTime(row.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
