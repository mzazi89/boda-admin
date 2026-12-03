import Link from "next/link";
import { Bike, Phone } from "lucide-react";

import { Logo } from "@/components/brand/logo";
import { UserMenu } from "@/components/app/user-menu";
import { NotificationBell, PulseRefresher } from "@/components/app/realtime";
import { RingController } from "@/components/shared/ring";
import { customerNav, riderNav } from "@/components/app/nav-config";
import { cn } from "@/lib/utils";
import { unreadCount } from "@/lib/notifications";
import { formatKenyanPhone } from "@/lib/money";
import { SITE } from "@/lib/site";
import type { SessionUser } from "@/lib/auth/session";

export async function CustomerShell({
  user,
  children,
}: {
  user: SessionUser;
  children: React.ReactNode;
}) {
  const unread = await unreadCount(user.id);

  return (
    <div className="flex min-h-dvh flex-col bg-ink-50/50">
      <PulseRefresher />
      <RingController role="customer" />
      <header className="sticky top-0 z-40 border-b border-ink-100 bg-white/90 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-6">
            <Logo />
            <nav className="hidden items-center gap-1 md:flex">
              {customerNav
                .filter((item) => item.href !== "/app/profile")
                .map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="rounded-lg px-3 py-2 text-[13px] font-semibold text-ink-600 transition hover:bg-ink-100 hover:text-ink-950"
                  >
                    {item.label}
                  </Link>
                ))}
            </nav>
          </div>

          <div className="flex items-center gap-1.5">
            <a
              href={`tel:${SITE.supportPhone.replace(/\s/g, "")}`}
              className="hidden items-center gap-1.5 rounded-full border border-ink-200 px-3 py-1.5 text-[12px] font-semibold text-ink-700 transition hover:border-ink-300 hover:bg-ink-50 sm:inline-flex"
            >
              <Phone className="h-3.5 w-3.5" /> {SITE.supportPhone}
            </a>
            <NotificationBell initialUnread={unread} />
            <UserMenu name={user.fullName} phone={user.phone} role={user.role} avatarUrl={user.avatarUrl} />
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-28 pt-5 sm:px-6 sm:pb-12 sm:pt-7">
        {children}
      </main>

      <BottomNav items={customerNav.filter((item) => item.mobile)} />
    </div>
  );
}

export async function RiderShell({
  user,
  children,
  availability,
}: {
  user: SessionUser;
  children: React.ReactNode;
  availability?: "ONLINE" | "OFFLINE";
}) {
  const unread = await unreadCount(user.id);

  return (
    <div className="flex min-h-dvh flex-col bg-ink-50/60">
      <PulseRefresher />
      <RingController role="rider" />
      <header className="sticky top-0 z-40 bg-ink-950 text-white">
        <div className="mx-auto flex h-16 max-w-3xl items-center justify-between gap-3 px-4">
          <div className="flex items-center gap-3">
            <Logo tone="light" href="/rider" />
          </div>
          <div className="flex items-center gap-1.5">
            {availability ? (
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10.5px] font-bold uppercase tracking-wide",
                  availability === "ONLINE"
                    ? "bg-volt-500/15 text-volt-300"
                    : "bg-white/10 text-white/60",
                )}
              >
                <span
                  className={cn(
                    "h-1.5 w-1.5 rounded-full",
                    availability === "ONLINE" ? "bg-volt-400" : "bg-white/40",
                  )}
                />
                {availability}
              </span>
            ) : null}
            <div className="[&_button]:text-white/80 [&_button:hover]:bg-white/10">
              <NotificationBell initialUnread={unread} />
            </div>
            <UserMenu name={user.fullName} phone={user.phone} role={user.role} avatarUrl={user.avatarUrl} />
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 pb-28 pt-4 sm:pb-10 sm:pt-6">{children}</main>

      <BottomNav items={riderNav.filter((item) => item.mobile)} dark />
    </div>
  );
}

function BottomNav({
  items,
  dark = false,
}: {
  items: Array<{ href: string; label: string; icon: typeof Bike }>;
  dark?: boolean;
}) {
  return (
    <nav
      className={cn(
        "fixed inset-x-0 bottom-0 z-40 border-t bg-white/95 backdrop-blur-xl sm:hidden",
        dark ? "border-white/10 bg-ink-950/95" : "border-ink-100",
      )}
    >
      <ul className="safe-bottom mx-auto flex max-w-md items-stretch justify-between px-2 pt-1.5">
        {items.map((item) => (
          <li key={item.href} className="flex-1">
            <Link
              href={item.href}
              className={cn(
                "flex flex-col items-center gap-1 rounded-xl px-1 py-1.5 text-[10.5px] font-semibold transition",
                dark
                  ? "text-white/50 hover:text-white active:text-volt-400"
                  : "text-ink-400 hover:text-ink-900 active:text-electric-600",
              )}
            >
              <item.icon className="h-[19px] w-[19px]" />
              <span className="truncate">{item.label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function PortalFooterNotice({ phone = SITE.supportPhone }: { phone?: string }) {
  return (
    <p className="mt-6 text-center text-[11px] text-ink-400">
      Need help? Call{" "}
      <a href={`tel:${phone.replace(/\s/g, "")}`} className="font-semibold text-ink-700">
        {formatKenyanPhone(phone)}
      </a>{" "}
      · Fares in KES · Africa/Nairobi
    </p>
  );
}
