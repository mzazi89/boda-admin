"use client";

import Link from "next/link";
import { LogOut, Settings, UserRound, Wallet } from "lucide-react";

import { logoutAction } from "@/actions/auth.actions";
import { UserAvatar } from "@/components/ui/misc";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ROLE_LABEL, type AppRole } from "@/lib/permissions";
import { formatKenyanPhone } from "@/lib/money";

export function UserMenu({
  name,
  phone,
  role,
  avatarUrl,
}: {
  name: string;
  phone: string;
  role: AppRole;
  avatarUrl?: string | null;
}) {
  const profileHref = role === "RIDER" ? "/rider/profile" : role === "CUSTOMER" ? "/app/profile" : "/admin/settings";

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button className="flex items-center gap-2 rounded-full p-0.5 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2">
          <UserAvatar name={name} src={avatarUrl} className="h-9 w-9 ring-2 ring-white" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuLabel className="pb-1">
          <span className="block text-[13px] font-semibold normal-case tracking-normal text-ink-950">
            {name}
          </span>
          <span className="block text-[11px] font-medium normal-case tracking-normal text-ink-400">
            {formatKenyanPhone(phone)} · {ROLE_LABEL[role]}
          </span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href={profileHref}>
            <UserRound /> My profile
          </Link>
        </DropdownMenuItem>
        {role === "RIDER" ? (
          <DropdownMenuItem asChild>
            <Link href="/rider/earnings">
              <Wallet /> Earnings
            </Link>
          </DropdownMenuItem>
        ) : null}
        {role === "CUSTOMER" ? (
          <DropdownMenuItem asChild>
            <Link href="/app/profile">
              <Settings /> Account settings
            </Link>
          </DropdownMenuItem>
        ) : null}
        <DropdownMenuSeparator />
        <form action={logoutAction}>
          <button type="submit" className="w-full">
            <DropdownMenuItem className="text-red-600 focus:bg-red-50 [&_svg]:text-red-500">
              <LogOut /> Sign out
            </DropdownMenuItem>
          </button>
        </form>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
