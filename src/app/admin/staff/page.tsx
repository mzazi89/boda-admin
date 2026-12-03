import { requirePermission } from "@/lib/auth/session";
import { PERMISSIONS, ROLE_LABEL, STAFF_STATUS_BADGE } from "@/lib/permissions";
import { listStaffForAdmin } from "@/lib/admin/queries";
import { deactivateStaffFormAction } from "@/actions/admin.actions";
import { ActionForm } from "@/components/admin/action-form";
import { AddMemberDialog } from "@/components/admin/staff-form";
import { PageHeader, SectionCard } from "@/components/app/primitives";
import { formatDateTime, cn } from "@/lib/utils";
import { formatKenyanPhone } from "@/lib/money";

export const metadata = { title: "Members & roles" };

export default async function AdminStaffPage() {
  const session = await requirePermission(PERMISSIONS.STAFF_MANAGE);
  const staff = await listStaffForAdmin();
  const active = staff.filter((member) => member.status === "ACTIVE").length;

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Administration"
        title="Members & roles"
        description={`${staff.length} member${staff.length === 1 ? "" : "s"} · ${active} active. New members sign in on this site with the phone and password you set.`}
        actions={<AddMemberDialog isOwner={session.user.role === "SUPER_ADMIN"} />}
      />

      <SectionCard title="Team" bodyClassName="p-0 sm:p-0">
        {staff.length === 0 ? (
          <p className="px-4 py-6 text-center text-[12px] text-ink-500">No members yet.</p>
        ) : (
          <ul className="divide-y divide-ink-100">
            {staff.map((member) => (
              <li key={member.id} className="flex flex-wrap items-center gap-2 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-2 text-[13px] font-semibold text-ink-950">
                    {member.name}
                    <span className="rounded-full bg-ink-50 px-2 py-0.5 text-[10px] font-semibold text-ink-600 ring-1 ring-inset ring-ink-200">
                      {ROLE_LABEL[member.role as keyof typeof ROLE_LABEL]}
                    </span>
                  </p>
                  <p className="text-[11px] text-ink-500">{formatKenyanPhone(member.phone)}</p>
                  <p className="text-[10.5px] text-ink-400">
                    {member.lastLoginAt ? `Last login ${formatDateTime(member.lastLoginAt)}` : "Never signed in"}
                  </p>
                </div>
                <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ring-inset", STAFF_STATUS_BADGE[member.status] ?? "")}>
                  {member.status}
                </span>
                <ActionForm
                  action={deactivateStaffFormAction}
                  label={member.status === "ACTIVE" ? "Deactivate" : "Reactivate"}
                  variant="ghost"
                >
                  <input type="hidden" name="userId" value={member.id} />
                </ActionForm>
              </li>
            ))}
          </ul>
        )}
      </SectionCard>

      <SectionCard title="What each role can do" description="Owner controls are never delegable">
        <ul className="space-y-2 text-[12px] text-ink-600">
          <li><span className="font-semibold text-ink-900">{ROLE_LABEL.SUPER_ADMIN}</span> — everything, including members, settings and audit.</li>
          <li><span className="font-semibold text-ink-900">{ROLE_LABEL.ADMIN}</span> — riders, customers, bookings and finance.</li>
          <li><span className="font-semibold text-ink-900">{ROLE_LABEL.SUPPORT}</span> — bookings, riders, customers and complaints.</li>
          <li><span className="font-semibold text-ink-900">{ROLE_LABEL.FINANCE}</span> — payments, commission, withdrawals and reports.</li>
        </ul>
      </SectionCard>
    </div>
  );
}
