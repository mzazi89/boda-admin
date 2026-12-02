import { requirePermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions";
import { listComplaintsForAdmin } from "@/lib/admin/queries";
import { updateComplaintAction } from "@/actions/admin.actions";
import { ActionForm } from "@/components/admin/action-form";
import { EmptyState, PageHeader } from "@/components/app/primitives";
import { Input } from "@/components/ui/input";
import { formatDateTime, cn } from "@/lib/utils";

export const metadata = { title: "Complaints" };

export default async function AdminComplaintsPage() {
  await requirePermission(PERMISSIONS.COMPLAINTS_VIEW);
  const rows = await listComplaintsForAdmin();

  return (
    <div className="space-y-4">
      <PageHeader eyebrow="Support" title="Complaints" description="Investigate and resolve customer issues with a full audit trail." />
      {rows.length === 0 ? (
        <EmptyState title="No complaints" description="Customer complaints will appear here." />
      ) : (
        <div className="space-y-2">
          {rows.map((row) => (
            <div key={row.id} className="rounded-2xl border border-ink-100 bg-white p-4 shadow-soft">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold text-ink-950">{row.subject}</p>
                  <p className="text-[11px] text-ink-400">{row.reference} · {row.customerName} · {formatDateTime(row.createdAt)}</p>
                  <p className="mt-1 max-w-2xl text-[12px] text-ink-600">{row.description}</p>
                </div>
                <div className="flex shrink-0 gap-1.5">
                  <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ring-inset", row.priority === "URGENT" ? "bg-red-50 text-red-700 ring-red-200" : "bg-ink-50 text-ink-600 ring-ink-200")}>{row.priority}</span>
                  <span className="rounded-full bg-electric-50 px-2 py-0.5 text-[10px] font-semibold text-electric-700 ring-1 ring-inset ring-electric-200">{row.status}</span>
                </div>
              </div>
              <ActionForm action={updateComplaintAction} label="Update" variant="outline" className="mt-3 flex flex-wrap items-end gap-2">
                <input type="hidden" name="complaintId" value={row.id} />
                <select name="status" className="h-8 rounded-lg border border-ink-200 px-2 text-[12px]" defaultValue="RESOLVED">
                  {["OPEN", "INVESTIGATING", "RESOLVED", "DISMISSED"].map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
                <Input name="resolution" placeholder="Resolution note" className="h-8 w-56" />
              </ActionForm>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
