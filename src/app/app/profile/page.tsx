import { eq } from "drizzle-orm";

import { db } from "@/lib/db";
import { customerProfiles } from "@/lib/db/schema";
import { requireCustomer } from "@/lib/auth/session";
import { PageHeader, SectionCard } from "@/components/app/primitives";
import { InstallAppButton } from "@/components/pwa/install-prompt";
import { CustomerProfileForm, ChangePasswordForm } from "@/components/customer/profile-forms";
import { UserAvatar } from "@/components/ui/misc";
import { formatKenyanPhone } from "@/lib/money";
import { ROLE_LABEL } from "@/lib/permissions";

export const metadata = { title: "Profile" };

export default async function CustomerProfilePage() {
  const session = await requireCustomer();
  const [profile] = await db.select().from(customerProfiles).where(eq(customerProfiles.userId, session.user.id)).limit(1);

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <PageHeader eyebrow="Account" title="My profile" description="Your details, usual pickup and password." />

      <div className="flex items-center gap-3 rounded-2xl border border-ink-100 bg-white p-4 shadow-soft">
        <UserAvatar name={session.user.fullName} src={session.user.avatarUrl} className="h-14 w-14" />
        <div>
          <p className="text-[15px] font-semibold text-ink-950">{session.user.fullName}</p>
          <p className="text-[12px] text-ink-500">{formatKenyanPhone(session.user.phone)}</p>
          <p className="text-[11px] text-ink-400">{ROLE_LABEL[session.user.role]} · {session.user.email ?? "no email"}</p>
        </div>
      </div>

      <SectionCard title="Personal details">
        <CustomerProfileForm
          fullName={session.user.fullName}
          email={session.user.email}
          defaultPickup={profile?.defaultPickup ?? null}
        />
      </SectionCard>

      <SectionCard title="Mobile app" description="Add BodaGo to your home screen — no store download.">
        <InstallAppButton />
      </SectionCard>

      <SectionCard title="Password">
        <ChangePasswordForm />
      </SectionCard>
    </div>
  );
}
