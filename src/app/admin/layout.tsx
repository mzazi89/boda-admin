import { requireStaff } from "@/lib/auth/session";
import { AdminMobileBar, AdminSidebar } from "@/components/admin/nav";
import { PulseRefresher } from "@/components/app/realtime";
import { AutoRefresh } from "@/components/shared/auto-refresh";
import { unreadCount } from "@/lib/notifications";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await requireStaff();
  const unread = await unreadCount(session.user.id);
  const user = {
    fullName: session.user.fullName,
    phone: session.user.phone,
    role: session.user.role,
    avatarUrl: session.user.avatarUrl,
  };

  return (
    <div className="min-h-dvh bg-ink-50/70">
      <PulseRefresher />
      <AutoRefresh seconds={20} />
      <AdminSidebar permissions={session.user.permissions} user={user} unread={unread} />
      <AdminMobileBar permissions={session.user.permissions} user={user} unread={unread} />
      <main className="lg:pl-64">
        <div className="mx-auto max-w-7xl px-4 py-5 sm:px-6 sm:py-7">{children}</div>
      </main>
    </div>
  );
}
