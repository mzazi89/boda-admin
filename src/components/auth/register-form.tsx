"use client";

import { useActionState } from "react";

import { registerCustomerAction, type AuthState } from "@/actions/auth.actions";
import { Field, FormError, PasswordInput, SubmitButton } from "@/components/forms/form-parts";
import { Input } from "@/components/ui/input";

const initialState: AuthState = {};

export function RegisterForm() {
  const [state, formAction] = useActionState(registerCustomerAction, initialState);

  return (
    <form action={formAction} className="space-y-4">
      <FormError message={state.error} />

      <Field label="Full name" htmlFor="fullName" error={state.fieldErrors?.fullName} required>
        <Input
          id="fullName"
          name="fullName"
          placeholder="Wanjiku Kamau"
          autoComplete="name"
          required
        />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Phone number"
          htmlFor="phone"
          hint="M-Pesa number"
          error={state.fieldErrors?.phone}
          required
        >
          <Input
            id="phone"
            name="phone"
            placeholder="0712 345 678"
            inputMode="tel"
            autoComplete="tel"
            required
          />
        </Field>

        <Field label="Email (optional)" htmlFor="email" error={state.fieldErrors?.email}>
          <Input id="email" name="email" type="email" placeholder="you@email.com" autoComplete="email" />
        </Field>
      </div>

      <Field
        label="Password"
        htmlFor="password"
        hint="8+ characters, 1 number"
        error={state.fieldErrors?.password}
        required
      >
        <PasswordInput name="password" id="password" autoComplete="new-password" required />
      </Field>

      <Field label="Confirm password" htmlFor="confirmPassword" error={state.fieldErrors?.confirmPassword} required>
        <PasswordInput name="confirmPassword" id="confirmPassword" autoComplete="new-password" required />
      </Field>

      <label className="flex items-start gap-2.5 rounded-xl bg-ink-50/70 p-3 text-[12px] leading-relaxed text-ink-600">
        <input type="checkbox" name="terms" className="mt-0.5 h-3.5 w-3.5 rounded border-ink-300" />
        <span>
          I agree to the{" "}
          <a href="/terms" target="_blank" rel="noreferrer" className="font-semibold text-electric-600 underline underline-offset-2 hover:text-electric-700">
            Terms of Service
          </a>{" "}
          and{" "}
          <a href="/privacy" target="_blank" rel="noreferrer" className="font-semibold text-electric-600 underline underline-offset-2 hover:text-electric-700">
            Privacy Policy
          </a>
          , including ride and payment records kept for accounting.
        </span>
      </label>
      {state.fieldErrors?.terms ? (
        <p className="text-[12px] font-medium text-red-600">{state.fieldErrors.terms}</p>
      ) : null}

      <SubmitButton size="lg" className="w-full">
        Create account
      </SubmitButton>
    </form>
  );
}
