"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2 } from "lucide-react";
import { toast } from "sonner";

import { settleCommissionAction } from "@/actions/admin.actions";
import { Button } from "@/components/ui/button";

export function SettleCommissionButton({ riderId, outstanding }: { riderId: string; outstanding: string }) {
  const [pending, startTransition] = useTransition();
  const [done, setDone] = useState(false);
  const router = useRouter();

  return (
    <Button
      size="sm"
      variant="outline"
      disabled={pending || done}
      onClick={() =>
        startTransition(async () => {
          const result = await settleCommissionAction(riderId);
          if (result.error) toast.error(result.error);
          else {
            toast.success(result.success ?? "Settled");
            setDone(true);
            router.refresh();
          }
        })
      }
    >
      {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
      Mark {outstanding} settled
    </Button>
  );
}
