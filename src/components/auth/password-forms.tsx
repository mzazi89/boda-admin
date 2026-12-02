"use client";

import { useActionState } from "react";
import Link from "next/link";
import { ArrowRight, Copy } from "lucide-react";
import { toast } from "sonner";

import {
  forgotPasswordAction,
  resetPasswordAction,
  type AuthState,
} from "@/actions/auth.actions";
import { Field, FormError, FormSuccess, PasswordInput, SubmitButton } from "@/components/forms/form-parts";
import { Input } from "@/components/ui/input";

const initialState: AuthState = {};

export function ForgotPasswordForm() {
  const [state, formAction] = useActionState(forgotPasswordAction, initialState);

  return (
    <form action={formAction} className="space-y-4">
      <FormError message={state.error} />
      <FormSuccess message={state.success} />

      {state.resetUrl ? (
        <div className="rounded-xl border border-electric-200 bg-electric-50 p-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-electric-700">
            Reset link generated
          </p>
          <p className="mt-1 text-[12px] leading-relaxed text-electric-900/80">
            No email provider is configured in this environment, so the one-time link is shown
            here. It expires in 60 minutes.
          </p>
          <div className="mt-2 flex items-center gap-2">
            <code className="min-w-0 flex-1 truncate rounded-lg bg-white px-2.5 py-2 text-[11px] text-ink-700 ring-1 ring-electric-200">
              {state.resetUrl}
            </code>
            <button
              type="button"
              onClick={async () => {
                await navigator.clipboard.writeText(state.resetUrl!);
                toast.success("Link copied");
              }}
              className="rounded-lg bg-white p-2 text-electric-700 ring-1 ring-electric-200 transition hover:bg-electric-100"
              aria-label="Copy reset link"
            >
              <Copy className="h-3.5 w-3.5" />
            </button>
          </div>
          <Link
            href={state.resetUrl.replace(/^https?:\/\/[^/]+/, "")}
            className="mt-2 inline-flex items-center gap-1 text-[12px] font-semibold text-electric-700 hover:underline"
          >
            Open reset page <ArrowRight className="h-3 w-3" />
          </Link>
        </div>
      ) : null}

      <Field label="Phone number or email" htmlFor="identifier" error={state.fieldErrors?.identifier}>
        <Input id="identifier" name="identifier" placeholder="0712 345 678" required />
      </Field>

      <SubmitButton size="lg" className="w-full">
        Send reset link
      </SubmitButton>

      <p className="text-center text-[12.5px] text-ink-500">
        Remembered it?{" "}
        <Link href="/login" className="font-semibold text-electric-600 hover:underline">
          Back to sign in
        </Link>
      </p>
    </form>
  );
}

export function ResetPasswordForm({ token }: { token: string }) {
  const [state, formAction] = useActionState(resetPasswordAction, initialState);

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="token" value={token} />
      <FormError message={state.error} />
      <FormSuccess message={state.success} />

      <Field label="New password" htmlFor="password" error={state.fieldErrors?.password}>
        <PasswordInput name="password" id="password" autoComplete="new-password" required />
      </Field>

      <Field
        label="Confirm new password"
        htmlFor="confirmPassword"
        error={state.fieldErrors?.confirmPassword}
      >
        <PasswordInput name="confirmPassword" id="confirmPassword" autoComplete="new-password" required />
      </Field>

      <SubmitButton size="lg" className="w-full" disabled={Boolean(state.success)}>
        Update password
      </SubmitButton>

      <p className="text-center text-[12.5px] text-ink-500">
        <Link href="/login" className="font-semibold text-electric-600 hover:underline">
          Return to sign in
        </Link>
      </p>
    </form>
  );
}
