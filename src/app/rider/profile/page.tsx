import Link from "next/link";

import { requireRider } from "@/lib/auth/session";
import { getRiderProfileBundle, getRiderStats } from "@/lib/bookings/queries";
import { PageHeader, SectionCard } from "@/components/app/primitives";
import { InstallAppButton } from "@/components/pwa/install-prompt";
import { RiderProfileForm } from "@/components/rider/forms";
import { UserAvatar } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { formatKES } from "@/lib/money";
import { formatKenyanPhone } from "@/lib/money";

export const metadata = { title: "Profile" };

export default async function RiderProfilePage() {
  const session = await requireRider();
  const [profile, stats] = await Promise.all([getRiderProfileBundle(session.user.id), getRiderStats(session.user.id)]);
  if (!profile) return null;

  return (
    <div className="space-y-4">
      <PageHeader eyebrow="Account" title="My profile" description="Keep your contact details current so dispatch can reach you." />

      <div className="flex items-center gap-3 rounded-2xl border border-ink-100 bg-white p-4 shadow-soft">
        <UserAvatar name={profile.fullName} src={profile.profilePhotoUrl} className="h-14 w-14" />
        <div className="min-w-0">
          <p className="text-[15px] font-semibold text-ink-950">{profile.fullName}</p>
          <p className="text-[12px] text-ink-500">{profile.motorbikeRegNo} · {formatKenyanPhone(profile.phone)}</p>
          <p className="text-[11px] text-ink-400">{stats.totalTrips} trips · {formatKES(stats.wallet?.lifetimeEarnings ?? "0")} lifetime</p>
        </div>
        <span className="ml-auto rounded-full bg-volt-50 px-2.5 py-1 text-[10.5px] font-semibold text-volt-800 ring-1 ring-volt-200">{profile.status}</span>
      </div>

      <SectionCard title="Edit details">
        <RiderProfileForm
          fullName={profile.fullName}
          email={profile.email}
          motorbikeModel={profile.motorbikeModel}
          serviceArea={profile.serviceArea}
          profilePhotoUrl={profile.profilePhotoUrl}
        />
      </SectionCard>

      <SectionCard title="Mobile app" description="Install the rider app on your phone's home screen.">
        <InstallAppButton />
      </SectionCard>

      <SectionCard title="Security" description="Change your password from your account settings">
        <Button asChild variant="outline" className="w-full"><Link href="/forgot-password">Reset password</Link></Button>
      </SectionCard>
    </div>
  );
}
