import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { requirePermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions";
import { getRideDetail } from "@/lib/bookings/queries";
import { listRidersForAdmin } from "@/lib/admin/queries";
import { adminCancelBookingAction, assignRiderAction } from "@/actions/admin.actions";
import { ActionForm } from "@/components/admin/action-form";
import { DataRow, PageHeader, SectionCard, StatusPill } from "@/components/app/primitives";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatKES, formatKenyanPhone } from "@/lib/money";
import { formatDateTime } from "@/lib/utils";
import { PAYMENT_METHOD_LABEL, STATUS_META } from "@/lib/bookings/status";

export default async function AdminBookingDetail({ params }: { params: Promise<{ id: string }> }) {
  const session = await requirePermission(PERMISSIONS.BOOKINGS_VIEW);
  const { id } = await params;
  const ride = await getRideDetail(id);
  if (!ride) notFound();

  const riders = await listRidersForAdmin({ status: "APPROVED" });
  const canAssign = session.user.permissions.includes(PERMISSIONS.BOOKINGS_ASSIGN);
  const canCancel = session.user.permissions.includes(PERMISSIONS.BOOKINGS_CANCEL);

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow={ride.bookingCode}
        title={STATUS_META[ride.status].label}
        description={`${ride.pickupLocation} → ${ride.destination}`}
        actions={<Button asChild variant="ghost" size="sm"><Link href="/admin/bookings"><ArrowLeft className="h-4 w-4" /> Bookings</Link></Button>}
      />

      <div className="grid gap-3 lg:grid-cols-3">
        <SectionCard className="lg:col-span-2" title="Ride details">
          <div className="flex flex-wrap items-center gap-2"><StatusPill status={ride.status} /></div>
          <div className="mt-2 divide-y divide-ink-100">
            <DataRow label="Customer" value={`${ride.customer.fullName} · ${formatKenyanPhone(ride.customer.phone)}`} />
            <DataRow label="Rider" value={ride.rider ? `${ride.rider.fullName} · ${ride.rider.motorbikeRegNo}` : "Not assigned"} />
            <DataRow label="Pickup" value={ride.pickupLocation} />
            <DataRow label="Destination" value={ride.destination} />
            <DataRow label="Fare" value={formatKES(ride.finalFare ?? ride.agreedFare ?? ride.estimatedFare)} />
            <DataRow label="Commission" value={ride.commissionAmount ? formatKES(ride.commissionAmount) : "—"} />
            <DataRow label="Rider earnings" value={ride.riderEarnings ? formatKES(ride.riderEarnings) : "—"} />
            <DataRow label="Payment" value={`${PAYMENT_METHOD_LABEL[ride.paymentMethod]} · ${ride.payment?.status ?? "PENDING"}`} />
            <DataRow label="Requested" value={formatDateTime(ride.createdAt)} />
            {ride.completedAt ? <DataRow label="Completed" value={formatDateTime(ride.completedAt)} /> : null}
            {ride.cancellationReason ? <DataRow label="Cancel reason" value={ride.cancellationReason} /> : null}
          </div>
        </SectionCard>

        <div className="space-y-3">
          {canAssign && ride.status === "SEARCHING" ? (
            <SectionCard title="Assign a rider" description="Manual dispatch">
              <ActionForm action={assignRiderAction} label="Assign rider" variant="electric" className="space-y-2">
                <input type="hidden" name="bookingId" value={ride.id} />
                <Select name="riderId">
                  <SelectTrigger><SelectValue placeholder="Choose rider" /></SelectTrigger>
                  <SelectContent>
                    {riders.map((rider) => (
                      <SelectItem key={rider.id} value={rider.id}>
                        {rider.name} · {rider.reg} {rider.availability === "ONLINE" ? "· online" : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </ActionForm>
            </SectionCard>
          ) : null}

          {canCancel && !["TRIP_COMPLETED", "CANCELLED"].includes(ride.status) ? (
            <SectionCard title="Cancel booking" description="Customer and rider are notified">
              <ActionForm action={adminCancelBookingAction} label="Cancel booking" variant="destructive" className="space-y-2">
                <input type="hidden" name="bookingId" value={ride.id} />
                <Input name="reason" placeholder="Reason for cancellation" required />
              </ActionForm>
            </SectionCard>
          ) : null}

          <SectionCard title="Timeline">
            <ul className="space-y-2">
              {ride.history.map((entry) => (
                <li key={entry.id} className="text-[11.5px]">
                  <p className="font-medium text-ink-800">{entry.note ?? STATUS_META[entry.status].label}</p>
                  <p className="text-[10.5px] text-ink-400">{formatDateTime(entry.createdAt)} · {entry.actorRole ?? "SYSTEM"}</p>
                </li>
              ))}
            </ul>
          </SectionCard>
        </div>
      </div>
    </div>
  );
}
