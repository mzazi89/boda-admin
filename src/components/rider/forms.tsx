"use client";

import { useActionState } from "react";
import { Banknote, Save, Upload } from "lucide-react";

import { requestWithdrawalAction, reuploadDocumentAction, updateRiderProfileAction } from "@/actions/rider.actions";
import type { ActionState } from "@/actions/types";
import { Field, FormError, FormSuccess, SubmitButton } from "@/components/forms/form-parts";
import { Input } from "@/components/ui/input";
import { UploadField } from "@/components/forms/upload-field";
import { formatKES } from "@/lib/money";

const initial: ActionState = {};

export function WithdrawForm({ available, phone }: { available: string; phone: string }) {
  const [state, action] = useActionState(requestWithdrawalAction, initial);

  return (
    <form action={action} className="space-y-3">
      <FormError message={state.error} />
      <FormSuccess message={state.success} />
      <Field label="Amount (KES)" htmlFor="amount" hint={`Available ${formatKES(available)}`} error={state.fieldErrors?.amount}>
        <Input id="amount" name="amount" inputMode="decimal" placeholder="500" required />
      </Field>
      <Field label="M-Pesa number" htmlFor="destinationPhone" error={state.fieldErrors?.destinationPhone}>
        <Input id="destinationPhone" name="destinationPhone" defaultValue={phone} inputMode="tel" required />
      </Field>
      <SubmitButton className="w-full" variant="volt" disabled={Number(available) < 100}>
        <Banknote className="h-4 w-4" /> Request withdrawal
      </SubmitButton>
      <p className="text-[11px] text-ink-400">Minimum KES 100. Finance pays out within 24 hours on business days.</p>
    </form>
  );
}

export function DocumentUploadForm({ type, label }: { type: string; label: string }) {
  const [state, action] = useActionState(reuploadDocumentAction, initial);

  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="type" value={type} />
      <FormError message={state.error} />
      <FormSuccess message={state.success} />
      <UploadField name="fileUrl" label={label} purpose={`RIDER_${type}`} required />
      <SubmitButton size="sm" variant="outline" className="w-full">
        <Upload className="h-3.5 w-3.5" /> Upload replacement
      </SubmitButton>
    </form>
  );
}

export function RiderProfileForm({
  fullName,
  email,
  motorbikeModel,
  serviceArea,
  profilePhotoUrl,
}: {
  fullName: string;
  email: string | null;
  motorbikeModel: string | null;
  serviceArea: string | null;
  profilePhotoUrl: string | null;
}) {
  const [state, action] = useActionState(updateRiderProfileAction, initial);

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
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Motorcycle model" htmlFor="motorbikeModel">
          <Input id="motorbikeModel" name="motorbikeModel" defaultValue={motorbikeModel ?? ""} />
        </Field>
        <Field label="Service area" htmlFor="serviceArea">
          <Input id="serviceArea" name="serviceArea" defaultValue={serviceArea ?? ""} />
        </Field>
      </div>
      <UploadField name="profilePhotoUrl" label="Profile photo" purpose="RIDER_PROFILE_PHOTO" accept="image/jpeg,image/png,image/webp" />
      <input type="hidden" name="profilePhotoUrlExisting" value={profilePhotoUrl ?? ""} />
      <SubmitButton className="w-full">
        <Save className="h-4 w-4" /> Save changes
      </SubmitButton>
    </form>
  );
}
