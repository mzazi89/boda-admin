"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu } from "lucide-react";
import { useState } from "react";

import { adminNav } from "@/components/app/nav-config";
import { Logo } from "@/components/brand/logo";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { UserMenu } from "@/components/app/user-menu";
import { NotificationBell } from "@/components/app/realtime";
import { cn } from "@/lib/utils";
import { ROLE_LABEL, type AppRole, type Permission } from "@/lib/permissions";

function NavList({ permissions }: { permissions: Permission[] }) {
  const pathname = usePathname();
  return (
    <nav className="space-y-5">
      {adminNav.map((group) => {
        const items = group.items.filter((item) => !item.permission || permissions.includes(item.permission as Permission));
        if (items.length === 0) return null;
        return (
          <div key={group.group}>
            <p className="mb-1.5 px-3 text-[10px] font-bold uppercase tracking-[0.16em] text-white/30">{group.group}</p>
            <ul className="space-y-0.5">
              {items.map((item) => {
                const active = item.href === "/admin" ? pathname === "/admin" : pathname.startsWith(item.href);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      className={cn(
                        "flex items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] font-medium transition",
                        active ? "bg-white/10 text-white" : "text-white/55 hover:bg-white/5 hover:text-white/90",
                      )}
                    >
                      <item.icon className={cn("h-4 w-4", active ? "text-volt-400" : "text-white/40")} />
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}

export function AdminSidebar({
  permissions,
  user,
  unread,
}: {
  permissions: Permission[];
  user: { fullName: string; phone: string; role: AppRole; avatarUrl: string | null };
  unread: number;
}) {
  return (
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-white/5 bg-ink-950 p-4 lg:flex">
      <div className="px-1 pb-5"><Logo tone="light" href="/admin" /></div>
      <div className="flex-1 overflow-y-auto scrollbar-thin"><NavList permissions={permissions} /></div>
      <div className="mt-4 rounded-xl bg-white/5 p-2.5">
        <div className="flex items-center gap-2">
          <UserMenu name={user.fullName} phone={user.phone} role={user.role} avatarUrl={user.avatarUrl} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[12px] font-semibold text-white">{user.fullName}</p>
            <p className="truncate text-[10.5px] text-white/40">{ROLE_LABEL[user.role]}</p>
          </div>
        </div>
      </div>
    </aside>
  );
}

export function AdminMobileBar({
  permissions,
  user,
  unread,
}: {
  permissions: Permission[];
  user: { fullName: string; phone: string; role: AppRole; avatarUrl: string | null };
  unread: number;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="sticky top-0 z-40 flex h-14 items-center justify-between gap-2 border-b border-ink-100 bg-white px-3 lg:hidden">
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger asChild>
          <button className="rounded-lg p-2 text-ink-600 hover:bg-ink-100" aria-label="Open menu">
            <Menu className="h-5 w-5" />
          </button>
        </SheetTrigger>
        <SheetContent side="left" className="w-72 border-0 bg-ink-950 p-4">
          <SheetHeader className="p-0 pb-4"><SheetTitle className="sr-only">Admin navigation</SheetTitle><Logo tone="light" href="/admin" /></SheetHeader>
          <div onClick={() => setOpen(false)}><NavList permissions={permissions} /></div>
        </SheetContent>
      </Sheet>
      <Logo href="/admin" />
      <div className="flex items-center gap-1">
        <NotificationBell initialUnread={unread} />
        <UserMenu name={user.fullName} phone={user.phone} role={user.role} avatarUrl={user.avatarUrl} />
      </div>
    </div>
  );
}
