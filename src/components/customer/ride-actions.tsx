"use client";

import { useActionState, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2, Phone, RefreshCw, ShieldCheck, Smartphone, Star, XCircle } from "lucide-react";
import { toast } from "sonner";

import {
  cancelRideAction,
  confirmCompletionAction,
  payWithMpesaAction,
  rateRideAction,
  refreshPickupCodeAction,
  simulatePaymentAction,
} from "@/actions/booking.actions";
import type { ActionState } from "@/actions/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { FormError, FormSuccess } from "@/components/forms/form-parts";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { formatKES } from "@/lib/money";
import { cn } from "@/lib/utils";

const initial: ActionState = {};

export function CancelRideDialog({
  bookingId,
  fee,
  windowMinutes,
  assigned,
}: {
  bookingId: string;
  fee: string;
  windowMinutes: number;
  assigned: boolean;
}) {
  const [state, formAction] = useActionState(cancelRideAction, initial);
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="text-red-600 hover:bg-red-50 hover:text-red-700">
          <XCircle className="h-4 w-4" /> Cancel ride
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Cancel this ride?</DialogTitle>
          <DialogDescription>
            {assigned
              ? `A rider already accepted. Cancel within ${windowMinutes} minutes of acceptance for free, after that a ${formatKES(fee)} fee applies.`
              : "No rider has accepted yet, so cancelling is free."}
          </DialogDescription>
        </DialogHeader>
        <form action={formAction} className="space-y-3">
          <input type="hidden" name="bookingId" value={bookingId} />
          <FormError message={state.error} />
          <FormSuccess message={state.success} />
          <div className="space-y-1.5">
            <Label htmlFor="reason">Why are you cancelling?</Label>
            <Textarea id="reason" name="reason" placeholder="Plans changed, rider too far…" required minLength={4} />
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              Keep ride
            </Button>
            <Button type="submit" variant="destructive">Cancel ride</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function PaymentPanel({
  bookingId,
  amount,
  paid,
  receipt,
  phone,
  simulated,
}: {
  bookingId: string;
  amount: string;
  paid: boolean;
  receipt: string | null;
  phone: string;
  simulated: boolean;
}) {
  const [state, formAction] = useActionState(payWithMpesaAction, initial);
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const [paymentId, setPaymentId] = useState<string | null>(
    (state.data?.paymentId as string | undefined) ?? null,
  );

  if (paid) {
    return (
      <div className="rounded-2xl border border-volt-200 bg-volt-50 p-4">
        <p className="flex items-center gap-2 text-[13px] font-semibold text-volt-900">
          <CheckCircle2 className="h-4 w-4" /> Paid {formatKES(amount)}
        </p>
        <p className="mt-1 text-[11.5px] text-volt-800/70">
          Receipt {receipt ?? "recorded"} · digital receipt available in Payments.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-ink-100 bg-white p-4">
      <p className="text-[13px] font-semibold text-ink-950">Settle {formatKES(amount)}</p>
      <p className="mt-0.5 text-[11.5px] text-ink-500">
        An M-Pesa prompt is sent to your phone. Enter your PIN to complete.
      </p>
      <form action={formAction} className="mt-3 space-y-2.5">
        <input type="hidden" name="bookingId" value={bookingId} />
        <FormError message={state.error} />
        <FormSuccess message={state.success} />
        {state.info ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11.5px] font-medium text-amber-900">
            {state.info}
          </div>
        ) : null}
        <div className="flex gap-2">
          <Input name="mpesaPhone" defaultValue={phone} inputMode="tel" className="h-10" />
          <Button type="submit" variant="electric" className="h-10 shrink-0">
            <Smartphone className="h-4 w-4" /> Pay
          </Button>
        </div>
      </form>

      {simulated ? (
        <Button
          variant="volt"
          className="mt-2 w-full"
          disabled={pending}
          onClick={() => {
            const id = paymentId ?? (state.data?.paymentId as string | undefined);
            if (!id) {
              toast.error("Start the M-Pesa request first.");
              return;
            }
            startTransition(async () => {
              const result = await simulatePaymentAction(id);
              if (result.error) toast.error(result.error);
              else {
                toast.success(result.success ?? "Payment confirmed");
                router.refresh();
              }
            });
          }}
        >
          {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
          Simulate M-Pesa confirmation
        </Button>
      ) : null}
    </div>
  );
}

export function ConfirmCompletionButton({ bookingId, confirmed }: { bookingId: string; confirmed: boolean }) {
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  if (confirmed) {
    return (
      <p className="flex items-center gap-1.5 text-[12px] font-semibold text-volt-700">
        <CheckCircle2 className="h-3.5 w-3.5" /> Trip confirmed
      </p>
    );
  }

  return (
    <Button
      variant="outline"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const result = await confirmCompletionAction(bookingId);
          if (result.error) toast.error(result.error);
          else {
            toast.success(result.success ?? "Confirmed");
            router.refresh();
          }
        })
      }
    >
      {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
      Confirm trip completed
    </Button>
  );
}

export function RatingForm({ bookingId, riderName }: { bookingId: string; riderName: string }) {
  const [state, formAction] = useActionState(rateRideAction, initial);
  const [stars, setStars] = useState(5);

  return (
    <form action={formAction} className="space-y-3 rounded-2xl border border-ink-100 bg-white p-4">
      <input type="hidden" name="bookingId" value={bookingId} />
      <input type="hidden" name="stars" value={stars} />
      <p className="text-[13px] font-semibold text-ink-950">Rate {riderName}</p>
      <FormError message={state.error} />
      <FormSuccess message={state.success} />
      <div className="flex gap-1.5">
        {[1, 2, 3, 4, 5].map((value) => (
          <button
            key={value}
            type="button"
            onClick={() => setStars(value)}
            aria-label={`${value} star${value > 1 ? "s" : ""}`}
            className="rounded-lg p-1 transition hover:scale-110"
          >
            <Star
              className={cn("h-6 w-6", value <= stars ? "fill-amber-400 text-amber-400" : "text-ink-200")}
            />
          </button>
        ))}
      </div>
      <Textarea name="comment" placeholder="How was the ride? (optional)" className="min-h-[64px]" />
      <Button type="submit" variant="electric" className="w-full" disabled={Boolean(state.success)}>
        Submit rating
      </Button>
    </form>
  );
}

export function PickupCodeCard({ code, bookingId }: { code: string; bookingId: string }) {
  const [value, setValue] = useState(code);
  const [pending, startTransition] = useTransition();

  return (
    <div className="rounded-2xl border border-electric-200 bg-electric-50 p-4">
      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-electric-700">Pickup code</p>
      <div className="mt-1.5 flex items-center justify-between gap-3">
        <p className="font-display text-3xl font-extrabold tracking-[0.3em] tabular text-electric-900">{value}</p>
        <Button
          size="sm"
          variant="ghost"
          disabled={pending}
          onClick={() =>
            startTransition(async () => {
              const result = await refreshPickupCodeAction(bookingId);
              if (result.code) {
                setValue(result.code);
                toast.success("New code generated");
              }
            })
          }
        >
          <RefreshCw className={cn("h-3.5 w-3.5", pending && "animate-spin")} /> New
        </Button>
      </div>
      <p className="mt-1 text-[11px] leading-relaxed text-electric-800/70">
        Share this only with your rider. The rider enters it to start the trip.
      </p>
    </div>
  );
}

export function CallRiderButton({ phone, name }: { phone: string; name: string }) {
  return (
    <a
      href={`tel:${phone}`}
      className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-volt-500 px-4 text-[13px] font-semibold text-ink-950 transition hover:bg-volt-400"
    >
      <Phone className="h-4 w-4" /> Call {name.split(" ")[0]}
    </a>
  );
}
