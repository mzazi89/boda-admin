"use client";

import { useActionState } from "react";
import { Save, ShieldCheck } from "lucide-react";

import { changePasswordAction, updateProfileAction } from "@/actions/profile.actions";
import { submitComplaintAction } from "@/actions/booking.actions";
import type { ActionState } from "@/actions/types";
import { Field, FormError, FormSuccess, PasswordInput, SubmitButton } from "@/components/forms/form-parts";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import Link from "next/link";

const initial: ActionState = {};

export function CustomerProfileForm({
  fullName,
  email,
  defaultPickup,
}: {
  fullName: string;
  email: string | null;
  defaultPickup: string | null;
}) {
  const [state, action] = useActionState(updateProfileAction, initial);
  return (
    <form action={action} className="space-y-3">
      <FormError message={state.error} />
      <FormSuccess message={state.success} />
      <Field label="Full name" htmlFor="fullName" error={state.fieldErrors?.fullName}>
        <Input id="fullName" name="fullName" defaultValue={fullName} required />
      </Field>
      <Field label="Email" htmlFor="email" error={state.fieldErrors?.email}>
        <Input id="email" name="email" type="email" defaultValue={email ?? ""} />
      </Field>
      <Field label="Usual pickup point" htmlFor="defaultPickup" hint="Pre-fills the booking form">
        <Input id="defaultPickup" name="defaultPickup" defaultValue={defaultPickup ?? ""} placeholder="e.g. Kenyatta Avenue, outside Bata" />
      </Field>
      <SubmitButton className="w-full"><Save className="h-4 w-4" /> Save profile</SubmitButton>
    </form>
  );
}

export function ChangePasswordForm() {
  const [state, action] = useActionState(changePasswordAction, initial);
  return (
    <form action={action} className="space-y-3">
      <FormError message={state.error} />
      <FormSuccess message={state.success} />
      <Field label="Current password" htmlFor="currentPassword" error={state.fieldErrors?.currentPassword}>
        <PasswordInput name="currentPassword" id="currentPassword" autoComplete="current-password" required />
      </Field>
      <Field label="New password" htmlFor="newPassword" error={state.fieldErrors?.newPassword}>
        <PasswordInput name="newPassword" id="newPassword" autoComplete="new-password" required />
      </Field>
      <Field label="Confirm new password" htmlFor="confirmPassword" error={state.fieldErrors?.confirmPassword}>
        <PasswordInput name="confirmPassword" id="confirmPassword" autoComplete="new-password" required />
      </Field>
      <SubmitButton variant="outline" className="w-full"><ShieldCheck className="h-4 w-4" /> Change password</SubmitButton>
    </form>
  );
}

export function ComplaintForm({ rides }: { rides: Array<{ id: string; code: string }> }) {
  const [state, action] = useActionState(submitComplaintAction, initial);
  return (
    <form action={action} className="space-y-3">
      <FormError message={state.error} />
      <FormSuccess message={state.success} />
      <Field label="Related ride" htmlFor="bookingId" hint="Optional">
        <select id="bookingId" name="bookingId" className="h-11 w-full rounded-xl border border-ink-200 px-3 text-sm">
          <option value="">Not about a specific ride</option>
          {rides.map((ride) => <option key={ride.id} value={ride.id}>{ride.code}</option>)}
        </select>
      </Field>
      <Field label="Category" htmlFor="category" error={state.fieldErrors?.category}>
        <select id="category" name="category" className="h-11 w-full rounded-xl border border-ink-200 px-3 text-sm" defaultValue="RIDE_QUALITY">
          {["RIDE_QUALITY", "PAYMENT", "SAFETY", "RIDER_CONDUCT", "APP_ISSUE", "OTHER"].map((c) => (
            <option key={c} value={c}>{c.replaceAll("_", " ").toLowerCase()}</option>
          ))}
        </select>
      </Field>
      <Field label="Subject" htmlFor="subject" error={state.fieldErrors?.subject}>
        <Input id="subject" name="subject" placeholder="Short summary" required minLength={5} />
      </Field>
      <Field label="What happened?" htmlFor="description" error={state.fieldErrors?.description}>
        <Textarea id="description" name="description" rows={5} placeholder="Give as much detail as you can." required minLength={15} />
      </Field>
      <SubmitButton className="w-full" variant="electric">Submit complaint</SubmitButton>
      <p className="text-center text-[11px] text-ink-400">
        Urgent safety issue? Call{" "}
        <a href="tel:+254741388986" className="font-semibold text-electric-600 underline underline-offset-2">
          +254 741 388 986
        </a>{" "}
        or{" "}
        <a href="https://wa.me/254741388986" target="_blank" rel="noreferrer" className="font-semibold text-electric-600 underline underline-offset-2">
          WhatsApp us
        </a>
      </p>
    </form>
  );
}
