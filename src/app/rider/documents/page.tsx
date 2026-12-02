import { requireRider } from "@/lib/auth/session";
import { getRiderProfileBundle } from "@/lib/bookings/queries";
import { PageHeader, SectionCard } from "@/components/app/primitives";
import { DocumentUploadForm } from "@/components/rider/forms";
import { Alert } from "@/components/ui/misc";
import { FileCheck2 } from "lucide-react";

export const metadata = { title: "Documents" };

const LABELS: Record<string, string> = {
  NATIONAL_ID: "National ID",
  DRIVING_LICENCE: "Driving licence",
  MOTORBIKE_PHOTO: "Motorcycle photo",
  GOOD_CONDUCT: "Certificate of good conduct",
};

export default async function RiderDocumentsPage() {
  const session = await requireRider();
  const profile = await getRiderProfileBundle(session.user.id);
  if (!profile) return null;

  return (
    <div className="space-y-4">
      <PageHeader eyebrow="Verification" title="Documents" description="Upload clear photos or PDFs. Replacements are re-verified by our team." />
      <Alert variant="info" title="Why we verify">
        Every rider must have a valid ID, licence and motorcycle photo on file before accepting rides.
      </Alert>

      {Object.entries(LABELS).map(([type, label]) => {
        const doc = profile.documents.find((d) => d.type === type);
        const tone =
          doc?.status === "VERIFIED"
            ? "text-volt-700 bg-volt-50 ring-volt-200"
            : doc?.status === "REJECTED"
              ? "text-red-700 bg-red-50 ring-red-200"
              : "text-amber-800 bg-amber-50 ring-amber-200";
        return (
          <SectionCard
            key={type}
            title={label}
            description={doc ? (doc.reviewNotes ?? `Status: ${doc.status.toLowerCase()}`) : "Not uploaded yet"}
            action={<span className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold ring-1 ring-inset ${tone}`}>{doc?.status ?? "MISSING"}</span>}
          >
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-ink-100 text-ink-500"><FileCheck2 className="h-4 w-4" /></span>
              <div className="min-w-0 flex-1">
                <DocumentUploadForm type={type} label={label} />
              </div>
            </div>
          </SectionCard>
        );
      })}
    </div>
  );
}
