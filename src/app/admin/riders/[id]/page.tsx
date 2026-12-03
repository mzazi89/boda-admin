import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, FileCheck2 } from "lucide-react";

import { requirePermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions";
import { getRiderProfileBundle, listRiderRides } from "@/lib/bookings/queries";
import { reviewRiderAction, reviewDocumentAction, suspendAccountAction } from "@/actions/admin.actions";
import { ActionForm } from "@/components/admin/action-form";
import { DataRow, PageHeader, SectionCard, StatusPill } from "@/components/app/primitives";
import { UserAvatar } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatKES, formatKenyanPhone } from "@/lib/money";
import { formatDateTime, cn } from "@/lib/utils";
import { RIDER_STATUS_META, type BookingStatus } from "@/lib/bookings/status";

export default async function AdminRiderDetail({ params }: { params: Promise<{ id: string }> }) {
  const session = await requirePermission(PERMISSIONS.RIDERS_VIEW);
  const { id } = await params;
  const profile = await getRiderProfileBundle(id);
  if (!profile) notFound();

  const rides = await listRiderRides(id, { limit: 10 });
  const meta = RIDER_STATUS_META[profile.status];
  const canApprove = session.user.permissions.includes(PERMISSIONS.RIDERS_APPROVE);

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Rider profile"
        title={profile.fullName}
        description={`${profile.motorbikeRegNo} · ${profile.motorbikeModel ?? "Motorcycle"} · ${formatKenyanPhone(profile.phone)}`}
        actions={<Button asChild variant="ghost" size="sm"><Link href="/admin/riders"><ArrowLeft className="h-4 w-4" /> Riders</Link></Button>}
      />

      <div className="grid gap-3 lg:grid-cols-3">
        <div className="space-y-3 lg:col-span-2">
          <SectionCard title="Details">
            <div className="flex items-center gap-3 pb-3">
              <UserAvatar name={profile.fullName} src={profile.profilePhotoUrl} className="h-12 w-12" />
              <div>
                <p className="text-[14px] font-semibold text-ink-950">{profile.fullName}</p>
                <span className={cn("mt-1 inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ring-inset", meta.tone)}>{meta.label}</span>
              </div>
            </div>
            <div className="divide-y divide-ink-100">
              <DataRow label="National ID" value={profile.nationalId} />
              <DataRow label="Service area" value={profile.serviceArea ?? "—"} />
              <DataRow label="Trips completed" value={profile.completedTrips} />
              <DataRow label="Rating" value={`${Number(profile.ratingAvg).toFixed(2)} (${profile.ratingCount})`} />
              <DataRow label="Availability" value={profile.availability} />
              {profile.rejectedReason ? <DataRow label="Rejection reason" value={profile.rejectedReason} /> : null}
            </div>
          </SectionCard>

          <SectionCard title="Documents" description="Verify each upload before approving">
            <ul className="space-y-2">
              {profile.documents.map((doc) => (
                <li key={doc.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-ink-100 p-3">
                  <FileCheck2 className="h-4 w-4 text-ink-400" />
                  <span className="flex-1 text-[12px] font-medium text-ink-800">{doc.type.replaceAll("_", " ")}</span>
                  <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ring-inset", doc.status === "VERIFIED" ? "bg-volt-50 text-volt-800 ring-volt-200" : doc.status === "REJECTED" ? "bg-red-50 text-red-700 ring-red-200" : "bg-amber-50 text-amber-800 ring-amber-200")}>{doc.status}</span>
                  <Button asChild variant="ghost" size="sm"><a href={doc.fileUrl} target="_blank" rel="noreferrer">View</a></Button>
                  <ActionForm action={reviewDocumentAction} label="Verify" variant="outline" className="inline-block">
                    <input type="hidden" name="documentId" value={doc.id} />
                    <input type="hidden" name="decision" value="VERIFIED" />
                  </ActionForm>
                  <ActionForm action={reviewDocumentAction} label="Reject" variant="ghost" className="inline-block">
                    <input type="hidden" name="documentId" value={doc.id} />
                    <input type="hidden" name="decision" value="REJECTED" />
                  </ActionForm>
                </li>
              ))}
            </ul>
          </SectionCard>

          <SectionCard title="Recent trips" bodyClassName="p-0 sm:p-0">
            <ul className="divide-y divide-ink-100">
              {rides.map((ride) => (
                <li key={ride.id} className="flex items-center gap-3 px-4 py-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[12px] font-medium text-ink-900">{ride.pickupLocation} → {ride.destination}</p>
                    <p className="text-[10.5px] text-ink-400">{ride.bookingCode} · {formatDateTime(ride.createdAt)}</p>
                  </div>
                  <span className="text-[12px] font-semibold tabular text-ink-950">{formatKES(ride.finalFare ?? ride.agreedFare ?? ride.estimatedFare)}</span>
                  <StatusPill status={ride.status as BookingStatus} dot={false} />
                </li>
              ))}
              {rides.length === 0 ? <li className="px-4 py-4 text-[12px] text-ink-500">No trips yet.</li> : null}
            </ul>
          </SectionCard>
        </div>

        <div className="space-y-3">
          {canApprove ? (
            <SectionCard title="Decision" description="Approve to let this rider accept rides">
              <ActionForm action={reviewRiderAction} label="Approve rider" variant="volt" className="space-y-2">
                <input type="hidden" name="riderId" value={id} />
                <input type="hidden" name="decision" value="APPROVED" />
              </ActionForm>
              <div className="mt-3 border-t border-ink-100 pt-3">
                <ActionForm action={reviewRiderAction} label="Reject application" variant="destructive" className="space-y-2">
                  <input type="hidden" name="riderId" value={id} />
                  <input type="hidden" name="decision" value="REJECTED" />
                  <Input name="reason" placeholder="Reason shown to rider" required />
                </ActionForm>
              </div>
            </SectionCard>
          ) : null}

          <SectionCard title="Suspend account">
            <ActionForm action={suspendAccountAction} label="Suspend" variant="outline" className="space-y-2">
              <input type="hidden" name="userId" value={id} />
              <Input name="reason" placeholder="Reason for suspension" required />
            </ActionForm>
          </SectionCard>
        </div>
      </div>
    </div>
  );
}
