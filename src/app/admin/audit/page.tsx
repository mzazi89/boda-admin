import { requirePermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions";
import { listAuditForAdmin } from "@/lib/admin/queries";
import { EmptyState, PageHeader } from "@/components/app/primitives";
import { formatDateTime } from "@/lib/utils";

export const metadata = { title: "Audit trail" };

export default async function AdminAuditPage() {
  await requirePermission(PERMISSIONS.AUDIT_VIEW);
  const rows = await listAuditForAdmin(80);

  return (
    <div className="space-y-4">
      <PageHeader eyebrow="Security" title="Audit trail" description="Append-only log of privileged actions: approvals, payouts, settings and cancellations." />
      {rows.length === 0 ? (
        <EmptyState title="No activity yet" description="Privileged actions will be recorded here." />
      ) : (
        <ul className="divide-y divide-ink-100 overflow-hidden rounded-2xl border border-ink-100 bg-white shadow-soft">
          {rows.map((row) => (
            <li key={row.id} className="px-4 py-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[12.5px] font-semibold text-ink-900">{row.action.replaceAll("_", " ").toLowerCase()}</p>
                <p className="text-[10.5px] text-ink-400">{formatDateTime(row.createdAt)}</p>
              </div>
              <p className="text-[11.5px] text-ink-600">{row.description}</p>
              <p className="text-[10.5px] text-ink-400">{row.actorName ?? "System"} · {row.actorRole ?? "SYSTEM"} · {row.entityType}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
