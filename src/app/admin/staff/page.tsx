import { requirePermission } from "@/lib/auth/session";
import { PERMISSIONS, PERMISSION_GROUPS, ROLE_LABEL, STAFF_ROLES, STAFF_STATUS_BADGE } from "@/lib/permissions";
import { listStaffForAdmin } from "@/lib/admin/queries";
import { createStaffAction, deactivateStaffAction } from "@/actions/admin.actions";
import { ActionForm } from "@/components/admin/action-form";
import { PageHeader, SectionCard } from "@/components/app/primitives";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatDateTime, cn } from "@/lib/utils";
import { formatKenyanPhone } from "@/lib/money";

export const metadata = { title: "Staff & roles" };

export default async function AdminStaffPage() {
  await requirePermission(PERMISSIONS.STAFF_MANAGE);
  const staff = await listStaffForAdmin();

  return (
    <div className="space-y-4">
      <PageHeader eyebrow="Administration" title="Staff & roles" description="Owner-only area. Create staff accounts and grant the minimum permissions they need." />

      <div className="grid gap-3 lg:grid-cols-5">
        <SectionCard className="lg:col-span-3" title="Team" bodyClassName="p-0 sm:p-0">
          <ul className="divide-y divide-ink-100">
            {staff.map((member) => (
              <li key={member.id} className="flex flex-wrap items-center gap-2 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-semibold text-ink-950">{member.name}</p>
                  <p className="text-[11px] text-ink-500">{ROLE_LABEL[member.role as keyof typeof ROLE_LABEL]} · {formatKenyanPhone(member.phone)}</p>
                  <p className="text-[10.5px] text-ink-400">{member.lastLoginAt ? `Last login ${formatDateTime(member.lastLoginAt)}` : "Never signed in"}</p>
                </div>
                <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ring-inset", STAFF_STATUS_BADGE[member.status] ?? "")}>{member.status}</span>
                <ActionForm
                  action={async () => deactivateStaffAction(member.id)}
                  label={member.status === "ACTIVE" ? "Deactivate" : "Reactivate"}
                  variant="ghost"
                />
              </li>
            ))}
          </ul>
        </SectionCard>

        <SectionCard className="lg:col-span-2" title="Create staff account" description="They sign in with the phone number and password you set">
          <ActionForm action={createStaffAction} label="Create account" variant="electric" className="space-y-2.5">
            <div className="space-y-1"><Label htmlFor="fullName">Full name</Label><Input id="fullName" name="fullName" required /></div>
            <div className="space-y-1"><Label htmlFor="phone">Phone</Label><Input id="phone" name="phone" placeholder="0712 345 678" required /></div>
            <div className="space-y-1"><Label htmlFor="email">Email (optional)</Label><Input id="email" name="email" type="email" /></div>
            <div className="space-y-1"><Label htmlFor="password">Temporary password</Label><Input id="password" name="password" type="text" placeholder="min 8 chars, 1 number" required /></div>
            <div className="space-y-1">
              <Label htmlFor="role">Role</Label>
              <select id="role" name="role" className="h-10 w-full rounded-xl border border-ink-200 px-3 text-sm" defaultValue="SUPPORT">
                {STAFF_ROLES.map((role) => <option key={role} value={role}>{ROLE_LABEL[role]}</option>)}
              </select>
            </div>
            <div className="space-y-1"><Label htmlFor="jobTitle">Job title</Label><Input id="jobTitle" name="jobTitle" placeholder="Support Agent" /></div>
            <fieldset className="rounded-xl border border-ink-100 p-2.5">
              <legend className="px-1 text-[11px] font-semibold uppercase tracking-wider text-ink-400">Extra permissions</legend>
              <div className="max-h-40 space-y-1.5 overflow-y-auto">
                {PERMISSION_GROUPS.flatMap((group) => group.permissions).filter((p) => !["dashboard.view", "settings.manage", "staff.manage", "audit.view"].includes(p)).map((permission) => (
                  <label key={permission} className="flex items-center gap-2 text-[11.5px] text-ink-600">
                    <input type="checkbox" name="permissions" value={permission} className="h-3.5 w-3.5 rounded border-ink-300" />
                    {permission}
                  </label>
                ))}
              </div>
            </fieldset>
          </ActionForm>
        </SectionCard>
      </div>
    </div>
  );
}
