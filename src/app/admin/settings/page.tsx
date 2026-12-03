import { requirePermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions";
import { getSettings } from "@/lib/settings";
import { updateSettingsAction } from "@/actions/admin.actions";
import { ActionForm } from "@/components/admin/action-form";
import { PageHeader, SectionCard } from "@/components/app/primitives";
import { InstallAppButton } from "@/components/pwa/install-prompt";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert } from "@/components/ui/misc";

export const metadata = { title: "Settings" };

function Check({ name, label, defaultChecked }: { name: string; label: string; defaultChecked: boolean }) {
  return (
    <label className="flex items-center gap-2 text-[12.5px] text-ink-700">
      <input type="checkbox" name={name} defaultChecked={defaultChecked} className="h-3.5 w-3.5 rounded border-ink-300" />
      {label}
    </label>
  );
}

export default async function AdminSettingsPage() {
  const session = await requirePermission(PERMISSIONS.SETTINGS_VIEW);
  const settings = await getSettings({ fresh: true });
  const canEdit = session.user.permissions.includes(PERMISSIONS.SETTINGS_MANAGE);

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Platform"
        title="Settings"
        description="Fares, commission, payments, service areas and notifications. Changes apply to the next booking."
        actions={<InstallAppButton />}
      />

      {!canEdit ? <Alert variant="warning" title="Read-only">Only the owner can change platform settings.</Alert> : null}

      <ActionForm action={updateSettingsAction} label="Save settings" variant="electric" className="space-y-3">
        <fieldset disabled={!canEdit} className="grid gap-3 lg:grid-cols-2">
          <SectionCard title="Brand & contact">
            <div className="space-y-2.5">
              <div className="space-y-1"><Label htmlFor="platformName">Platform name</Label><Input id="platformName" name="platformName" defaultValue={settings.platformName} required /></div>
              <div className="space-y-1"><Label htmlFor="supportPhone">Support phone</Label><Input id="supportPhone" name="supportPhone" defaultValue={settings.supportPhone} required /></div>
              <div className="space-y-1"><Label htmlFor="supportWhatsapp">Support WhatsApp</Label><Input id="supportWhatsapp" name="supportWhatsapp" defaultValue={settings.supportWhatsapp ?? ""} inputMode="tel" /></div>
              <div className="space-y-1"><Label htmlFor="supportEmail">Support email</Label><Input id="supportEmail" name="supportEmail" defaultValue={settings.supportEmail ?? ""} /></div>
              <div className="space-y-1"><Label htmlFor="contactAddress">Address</Label><Input id="contactAddress" name="contactAddress" defaultValue={settings.contactAddress ?? ""} /></div>
              <div className="space-y-1"><Label htmlFor="logoUrl">Logo URL</Label><Input id="logoUrl" name="logoUrl" defaultValue={settings.logoUrl ?? ""} /></div>
            </div>
          </SectionCard>

          <SectionCard title="Fares">
            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1"><Label htmlFor="baseFare">Base fare</Label><Input id="baseFare" name="baseFare" defaultValue={settings.baseFare} inputMode="decimal" /></div>
              <div className="space-y-1"><Label htmlFor="perKmFare">Per km</Label><Input id="perKmFare" name="perKmFare" defaultValue={settings.perKmFare} inputMode="decimal" /></div>
              <div className="space-y-1"><Label htmlFor="minimumFare">Minimum fare</Label><Input id="minimumFare" name="minimumFare" defaultValue={settings.minimumFare} inputMode="decimal" /></div>
              <div className="space-y-1"><Label htmlFor="cancellationFee">Cancellation fee</Label><Input id="cancellationFee" name="cancellationFee" defaultValue={settings.cancellationFee} inputMode="decimal" /></div>
              <div className="space-y-1"><Label htmlFor="cancellationWindowMinutes">Free cancel window (min)</Label><Input id="cancellationWindowMinutes" name="cancellationWindowMinutes" defaultValue={settings.cancellationWindowMinutes} inputMode="numeric" /></div>
              <div className="space-y-1">
                <Label htmlFor="commissionType">Commission type</Label>
                <select id="commissionType" name="commissionType" defaultValue={settings.commissionType} className="h-10 w-full rounded-xl border border-ink-200 px-3 text-sm">
                  <option value="PERCENTAGE">Percentage</option>
                  <option value="FIXED">Fixed amount</option>
                </select>
              </div>
              <div className="space-y-1"><Label htmlFor="commissionValue">Commission value</Label><Input id="commissionValue" name="commissionValue" defaultValue={settings.commissionValue} inputMode="decimal" /></div>
              <div className="space-y-1"><Label htmlFor="maxOutstandingCommission">Max unpaid commission (KES)</Label><Input id="maxOutstandingCommission" name="maxOutstandingCommission" defaultValue={settings.maxOutstandingCommission} inputMode="decimal" /></div>
            </div>
          </SectionCard>

          <SectionCard title="Payments & hours">
            <div className="space-y-2.5">
              <Check name="mpesaEnabled" label="Accept M-Pesa" defaultChecked={settings.paymentMethods.mpesa} />
              <Check name="cashEnabled" label="Accept cash" defaultChecked={settings.paymentMethods.cash} />
              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1"><Label htmlFor="openTime">Opens</Label><Input id="openTime" name="openTime" defaultValue={settings.operatingHours.open} placeholder="05:00" /></div>
                <div className="space-y-1"><Label htmlFor="closeTime">Closes</Label><Input id="closeTime" name="closeTime" defaultValue={settings.operatingHours.close} placeholder="23:00" /></div>
              </div>
              <Check name="alwaysOpen" label="Open 24 hours" defaultChecked={settings.operatingHours.alwaysOpen} />
            </div>
          </SectionCard>

          <SectionCard title="Service areas & notifications">
            <div className="space-y-2.5">
              <div className="space-y-1">
                <Label htmlFor="serviceAreas">Service areas (comma separated)</Label>
                <Input id="serviceAreas" name="serviceAreas" defaultValue={settings.serviceAreas.join(", ")} />
              </div>
              <Check name="notifyCustomerSms" label="SMS customers on ride updates" defaultChecked={settings.notifications.customerSms} />
              <Check name="notifyRiderSms" label="SMS riders on new requests" defaultChecked={settings.notifications.riderSms} />
              <Check name="notifyEmail" label="Email operational alerts" defaultChecked={settings.notifications.emailAlerts} />
              <Check name="notifyPush" label="Browser push notifications" defaultChecked={settings.notifications.push} />
            </div>
          </SectionCard>
        </fieldset>
      </ActionForm>
    </div>
  );
}
