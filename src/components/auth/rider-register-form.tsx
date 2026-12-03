"use client";

import { useActionState } from "react";
import { Bike, IdCard, ShieldCheck } from "lucide-react";

import { registerRiderAction, type AuthState } from "@/actions/auth.actions";
import { Field, FormError, PasswordInput, SubmitButton } from "@/components/forms/form-parts";
import { UploadField } from "@/components/forms/upload-field";
import { Input } from "@/components/ui/input";
import { Alert } from "@/components/ui/misc";

const initialState: AuthState = {};

function Section({
  icon: Icon,
  title,
  description,
  children,
}: {
  icon: typeof Bike;
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-ink-100 bg-white p-4 shadow-soft sm:p-5">
      <header className="mb-4 flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-ink-950 text-volt-400">
          <Icon className="h-4 w-4" />
        </span>
        <div>
          <h2 className="font-display text-[15px] font-semibold text-ink-950">{title}</h2>
          <p className="text-[12px] text-ink-500">{description}</p>
        </div>
      </header>
      <div className="space-y-4">{children}</div>
    </section>
  );
}

export function RiderRegisterForm() {
  const [state, formAction] = useActionState(registerRiderAction, initialState);

  return (
    <form action={formAction} className="space-y-4">
      <FormError message={state.error} />

      <Alert variant="info" title="What happens next" icon>
        Your application goes to the operations team for document checks. You can sign in
        immediately, but you can only accept rides once approved.
      </Alert>

      <Section
        icon={ShieldCheck}
        title="Personal details"
        description="Use the same names as on your national ID."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Full name" htmlFor="fullName" error={state.fieldErrors?.fullName} required>
            <Input id="fullName" name="fullName" placeholder="Peter Mwangi" autoComplete="name" required />
          </Field>
          <Field label="Phone number" htmlFor="phone" error={state.fieldErrors?.phone} required>
            <Input id="phone" name="phone" placeholder="0722 000 101" inputMode="tel" required />
          </Field>
          <Field label="Email (optional)" htmlFor="email" error={state.fieldErrors?.email}>
            <Input id="email" name="email" type="email" placeholder="you@email.com" />
          </Field>
          <Field
            label="National ID number"
            htmlFor="nationalId"
            error={state.fieldErrors?.nationalId}
            required
          >
            <Input id="nationalId" name="nationalId" placeholder="12345678" inputMode="numeric" required />
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Password" htmlFor="password" error={state.fieldErrors?.password} required>
            <PasswordInput name="password" id="password" autoComplete="new-password" required />
          </Field>
          <Field
            label="Confirm password"
            htmlFor="confirmPassword"
            error={state.fieldErrors?.confirmPassword}
            required
          >
            <PasswordInput name="confirmPassword" id="confirmPassword" autoComplete="new-password" required />
          </Field>
        </div>
      </Section>

      <Section
        icon={Bike}
        title="Motorcycle details"
        description="Only roadworthy motorcycles with valid insurance are approved."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Registration number"
            htmlFor="motorbikeRegNo"
            hint="Any format · KMFA 123B or KMFA123B"
            error={state.fieldErrors?.motorbikeRegNo}
            required
          >
            <Input
              id="motorbikeRegNo"
              name="motorbikeRegNo"
              placeholder="KMFA 123B"
              autoCapitalize="characters"
              autoComplete="off"
              required
            />
          </Field>
          <Field
            label="Motorcycle model"
            htmlFor="motorbikeModel"
            error={state.fieldErrors?.motorbikeModel}
            required
          >
            <Input id="motorbikeModel" name="motorbikeModel" placeholder="Boxer BM 150" required />
          </Field>
        </div>
        <Field
          label="Service area"
          htmlFor="serviceArea"
          hint="Optional"
          error={state.fieldErrors?.serviceArea}
        >
          <Input id="serviceArea" name="serviceArea" placeholder="Kasarani, Nairobi" />
        </Field>
      </Section>

      <Section
        icon={IdCard}
        title="Verification documents"
        description="Clear photos or PDFs. Rejected documents can be re-uploaded from your dashboard."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <UploadField
            name="profilePhotoUrl"
            label="Profile photo"
            purpose="RIDER_PROFILE_PHOTO"
            accept="image/jpeg,image/png,image/webp"
            error={state.fieldErrors?.profilePhotoUrl}
            required
          />
          <UploadField
            name="motorbikePhotoUrl"
            label="Motorcycle photo"
            purpose="RIDER_MOTORBIKE_PHOTO"
            accept="image/jpeg,image/png,image/webp"
            error={state.fieldErrors?.motorbikePhotoUrl}
            required
          />
          <UploadField
            name="idDocumentUrl"
            label="National ID"
            purpose="RIDER_NATIONAL_ID"
            error={state.fieldErrors?.idDocumentUrl}
            required
          />
          <UploadField
            name="licenceDocumentUrl"
            label="Driving licence"
            purpose="RIDER_LICENCE"
            error={state.fieldErrors?.licenceDocumentUrl}
            required
          />
        </div>
      </Section>

      <label className="flex items-start gap-2.5 rounded-xl bg-ink-50/70 p-3 text-[12px] leading-relaxed text-ink-600">
        <input type="checkbox" name="terms" className="mt-0.5 h-3.5 w-3.5 rounded border-ink-300" />
        <span>
          I confirm the documents are genuine and I hold a valid licence and motorcycle insurance.
          I accept the rider terms, commission structure and safety code.
        </span>
      </label>
      {state.fieldErrors?.terms ? (
        <p className="text-[12px] font-medium text-red-600">{state.fieldErrors.terms}</p>
      ) : null}

      <SubmitButton size="lg" className="w-full">
        Submit application
      </SubmitButton>
    </form>
  );
}
