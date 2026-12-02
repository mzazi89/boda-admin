"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { LogIn } from "lucide-react";

import { loginAction, type AuthState } from "@/actions/auth.actions";
import { Field, FormError, PasswordInput, SubmitButton } from "@/components/forms/form-parts";
import { Input } from "@/components/ui/input";
import { DEMO_ACCOUNTS } from "@/lib/site";

const initialState: AuthState = {};

export function LoginForm({ showDemo = false }: { showDemo?: boolean }) {
  const [state, formAction] = useActionState(loginAction, initialState);
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");

  return (
    <div className="space-y-5">
      <form action={formAction} className="space-y-4">
        <FormError message={state.error} />

        <Field label="Phone number or email" htmlFor="identifier" error={state.fieldErrors?.identifier}>
          <Input
            id="identifier"
            name="identifier"
            placeholder="0712 345 678"
            autoComplete="username"
            inputMode="text"
            value={identifier}
            onChange={(event) => setIdentifier(event.target.value)}
            required
          />
        </Field>

        <Field label="Password" htmlFor="password" error={state.fieldErrors?.password}>
          <PasswordInput
            key={password || "empty"}
            name="password"
            id="password"
            autoComplete="current-password"
            required
            defaultValue={password}
          />
        </Field>

        <div className="flex items-center justify-between pt-1">
          <label className="flex items-center gap-2 text-[12.5px] text-ink-500">
            <input type="checkbox" name="remember" className="h-3.5 w-3.5 rounded border-ink-300" />
            Keep me signed in
          </label>
          <Link href="/forgot-password" className="text-[12.5px] font-semibold text-electric-600 hover:underline">
            Forgot password?
          </Link>
        </div>

        <SubmitButton size="lg" className="w-full">
          <LogIn className="h-4 w-4" /> Sign in
        </SubmitButton>
      </form>

      {showDemo ? (
        <div className="rounded-2xl border border-dashed border-ink-200 bg-ink-50/60 p-3.5">
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-400">
            Demo accounts — tap to fill
          </p>
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
            {DEMO_ACCOUNTS.map((account) => (
              <button
                key={account.phone}
                type="button"
                onClick={() => {
                  setIdentifier(account.phone);
                  setPassword(account.password);
                }}
                className="rounded-lg border border-ink-200 bg-white px-2 py-1.5 text-[11.5px] font-semibold text-ink-700 transition hover:border-electric-400 hover:text-electric-700"
              >
                {account.label}
              </button>
            ))}
          </div>
          <p className="mt-2 text-[11px] leading-relaxed text-ink-400">
            Password is filled automatically. Remove these seed accounts before going live.
          </p>
        </div>
      ) : null}

      <div className="relative py-1 text-center">
        <span className="relative z-10 bg-white px-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-300">
          New here?
        </span>
        <span className="absolute left-0 top-1/2 h-px w-full bg-ink-100" />
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        <Link
          href="/register"
          className="inline-flex h-11 items-center justify-center rounded-xl border border-ink-200 bg-white text-sm font-semibold text-ink-900 transition hover:border-ink-300 hover:bg-ink-50"
        >
          Create customer account
        </Link>
        <Link
          href="/register/rider"
          className="inline-flex h-11 items-center justify-center rounded-xl border border-ink-200 bg-white text-sm font-semibold text-ink-900 transition hover:border-ink-300 hover:bg-ink-50"
        >
          Apply as a rider
        </Link>
      </div>
    </div>
  );
}
