"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Copy, Loader2, Plus, RefreshCw, UserPlus } from "lucide-react";
import { toast } from "sonner";

import { createStaffAction } from "@/actions/admin.actions";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FormError } from "@/components/forms/form-parts";
import { PERMISSION_GROUPS, ROLE_LABEL } from "@/lib/permissions";
import type { ActionState } from "@/actions/types";

const initial: ActionState = {};

const HIDDEN = ["dashboard.view", "settings.manage", "staff.manage", "audit.view"];

function randomPassword() {
  const letters = "abcdefghjkmnpqrstuvwxyz";
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const digits = "23456789";
  const pick = (set: string, n: number) =>
    Array.from({ length: n }, () => set[Math.floor(Math.random() * set.length)]).join("");
  return `${pick(upper, 2)}${pick(letters, 5)}${pick(digits, 3)}@`;
}

export function AddMemberDialog({ isOwner }: { isOwner: boolean }) {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(createStaffAction, initial);
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("SUPPORT");
  const router = useRouter();

  useEffect(() => {
    if (!state.success) return;
    toast.success(state.success);
    setOpen(false);
    setPassword("");
    router.refresh();
  }, [state.success, router]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="electric">
          <UserPlus className="h-4 w-4" /> Add member
        </Button>
      </DialogTrigger>

      <DialogContent className="max-h-[90dvh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Add a member</DialogTitle>
          <DialogDescription>
            They sign in at the admin site with this phone number and password.
          </DialogDescription>
        </DialogHeader>

        <form action={formAction} className="space-y-2.5">
          <div className="grid gap-2.5 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="fullName">Full name</Label>
              <Input id="fullName" name="fullName" required placeholder="Jane Wanjiku" />
              {state.fieldErrors?.fullName ? <p className="text-[11px] text-red-600">{state.fieldErrors.fullName}</p> : null}
            </div>
            <div className="space-y-1">
              <Label htmlFor="phone">Phone</Label>
              <Input id="phone" name="phone" required placeholder="0712 345 678" inputMode="tel" />
              {state.fieldErrors?.phone ? <p className="text-[11px] text-red-600">{state.fieldErrors.phone}</p> : null}
            </div>
          </div>

          <div className="space-y-1">
            <Label htmlFor="email">Email (optional)</Label>
            <Input id="email" name="email" type="email" placeholder="jane@bodagataka.com" />
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="role">Role</Label>
              <select
                id="role"
                name="role"
                value={role}
                onChange={(event) => setRole(event.target.value)}
                className="h-10 w-full rounded-xl border border-ink-200 bg-white px-3 text-sm"
              >
                {(isOwner ? (["ADMIN", "SUPPORT", "FINANCE", "SUPER_ADMIN"] as const) : (["ADMIN", "SUPPORT", "FINANCE"] as const)).map(
                  (value) => (
                    <option key={value} value={value}>
                      {ROLE_LABEL[value]}
                    </option>
                  ),
                )}
              </select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="jobTitle">Job title</Label>
              <Input id="jobTitle" name="jobTitle" placeholder="Support agent" />
            </div>
          </div>

          <div className="space-y-1">
            <Label htmlFor="password">Password</Label>
            <div className="flex gap-2">
              <Input
                id="password"
                name="password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="min 8 chars, 1 number"
                className="font-mono text-[13px]"
              />
              <Button type="button" variant="outline" className="shrink-0" onClick={() => setPassword(randomPassword())}>
                <RefreshCw className="h-3.5 w-3.5" /> Generate
              </Button>
              <Button
                type="button"
                variant="outline"
                className="shrink-0 px-2"
                disabled={!password}
                onClick={() => {
                  navigator.clipboard?.writeText(password);
                  toast.success("Password copied");
                }}
                aria-label="Copy password"
              >
                <Copy className="h-3.5 w-3.5" />
              </Button>
            </div>
            {state.fieldErrors?.password ? <p className="text-[11px] text-red-600">{state.fieldErrors.password}</p> : null}
          </div>

          <fieldset className="rounded-xl border border-ink-100 p-2.5">
            <legend className="px-1 text-[10.5px] font-semibold uppercase tracking-wider text-ink-400">
              Extra permissions
            </legend>
            <p className="mb-1.5 text-[10.5px] leading-snug text-ink-400">
              Added on top of what the role already allows. Owner-only powers are never grantable.
            </p>
            <div className="max-h-36 space-y-1.5 overflow-y-auto">
              {PERMISSION_GROUPS.flatMap((group) => group.permissions)
                .filter((permission) => !HIDDEN.includes(permission))
                .map((permission) => (
                  <label key={permission} className="flex items-center gap-2 text-[11.5px] text-ink-600">
                    <input type="checkbox" name="permissions" value={permission} className="h-3.5 w-3.5 rounded border-ink-300" />
                    {permission}
                  </label>
                ))}
            </div>
          </fieldset>

          <FormError message={state.error} />

          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="electric" disabled={pending}>
              {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />} Create member
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
