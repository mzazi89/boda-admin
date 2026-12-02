import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { requireSession, homeForRole } from "@/lib/auth/session";

export default async function ForbiddenPage() {
  const session = await requireSession();
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-ink-50 px-6 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50 text-red-500 ring-1 ring-red-100">
        <ShieldAlert className="h-6 w-6" />
      </span>
      <h1 className="mt-4 font-display text-2xl font-extrabold text-ink-950">Access denied</h1>
      <p className="mt-1 max-w-sm text-sm text-ink-500">
        Your role does not include permission for that area. Ask the owner to update your staff permissions.
      </p>
      <Button asChild className="mt-6"><Link href={homeForRole(session.user.role)}>Back to my dashboard</Link></Button>
    </div>
  );
}
