"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Smartphone } from "lucide-react";
import { toast } from "sonner";

import { payCommissionAction } from "@/actions/rider.actions";
import { FormError } from "@/components/forms/form-parts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatKES } from "@/lib/money";
import type { ActionState } from "@/actions/types";

const initial: ActionState = {};

export function PayCommission({ outstanding, phone }: { outstanding: string; phone: string }) {
  const [state, formAction, pending] = useActionState(payCommissionAction, initial);
  const router = useRouter();

  useEffect(() => {
    if (state.success) {
      toast.success(state.success);
      router.refresh();
    }
    if (state.error) toast.error(state.error);
  }, [state.success, state.error, router]);

  if (Number(outstanding) <= 0) {
    return <p className="text-[12px] text-ink-500">No commission owed. You are fully settled.</p>;
  }

  return (
    <form action={formAction} className="space-y-2">
      <p className="text-[12px] text-ink-600">
        Pay <span className="font-semibold text-ink-950">{formatKES(outstanding)}</span> with M-Pesa. An STK prompt
        opens on your phone.
      </p>
      <FormError message={state.error} />
      <div className="flex gap-2">
        <Input name="phone" defaultValue={phone} inputMode="tel" className="h-10" placeholder="07XX XXX XXX" />
        <Button type="submit" variant="volt" className="h-10 shrink-0" disabled={pending}>
          {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Smartphone className="h-4 w-4" />}
          Pay commission
        </Button>
      </div>
    </form>
  );
}
