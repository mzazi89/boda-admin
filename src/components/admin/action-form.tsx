"use client";

import { useActionState } from "react";
import type { ActionState } from "@/actions/types";
import { FormError, FormSuccess } from "@/components/forms/form-parts";
import { Button, type ButtonProps } from "@/components/ui/button";

export function ActionForm({
  action,
  children,
  label,
  variant = "default",
  size = "sm",
  className,
}: {
  action: (state: ActionState, formData: FormData) => Promise<ActionState>;
  children?: React.ReactNode;
  label: string;
  variant?: ButtonProps["variant"];
  size?: ButtonProps["size"];
  className?: string;
}) {
  const [state, formAction] = useActionState(action, {});
  return (
    <form action={formAction} className={className}>
      {children}
      <FormError message={state.error} />
      <FormSuccess message={state.success} />
      <Button type="submit" variant={variant} size={size} className="mt-1.5">{label}</Button>
    </form>
  );
}
