"use client";

import { useActionState, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, MapPin, Navigation, Phone, X } from "lucide-react";
import { toast } from "sonner";

import {
  completeTripAction,
  markArrivedAction,
  markArrivingAction,
  quoteRideAction,
  rejectRideAction,
  riderCancelAction,
  setAvailabilityAction,
  startTripAction,
} from "@/actions/rider.actions";
import type { ActionState } from "@/actions/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { FormError } from "@/components/forms/form-parts";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatKES, formatKenyanPhone } from "@/lib/money";
import { cn } from "@/lib/utils";

const initial: ActionState = {};

export function AvailabilityToggle({ online }: { online: boolean }) {
  const [optimistic, setOptimistic] = useState(online);
  const [pending, startTransition] = useTransition();

  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl bg-ink-950 p-4 text-white">
      <div>
        <p className="text-[13px] font-semibold">{optimistic ? "You are online" : "You are offline"}</p>
        <p className="text-[11px] text-white/50">
          {optimistic ? "Requests are pushed to you now." : "Go online to receive ride requests."}
        </p>
      </div>
      <div className="flex items-center gap-2">
        {pending ? <Loader2 className="h-4 w-4 animate-spin text-white/60" /> : null}
        <Switch
          checked={optimistic}
          disabled={pending}
          onCheckedChange={(next) => {
            setOptimistic(next);
            startTransition(async () => {
              const result = await setAvailabilityAction(next ? "ONLINE" : "OFFLINE");
              if (result.error) {
                setOptimistic(!next);
                toast.error(result.error);
              } else {
                toast.success(result.success ?? "Updated");
                window.dispatchEvent(new Event("boda:pulse"));
              }
            });
          }}
        />
      </div>
    </div>
  );
}

export function OfferCard({
  offer,
  myQuote,
}: {
  offer: {
    bookingId: string;
    bookingCode: string;
    pickupLocation: string;
    destination: string;
    fare: string;
    paymentMethod: string;
    instructions: string | null;
    distanceKm: string | null;
  };
  myQuote?: { amount: string; status: string } | null;
}) {
  const [state, formAction] = useActionState(quoteRideAction, initial);
  const [pending, startTransition] = useTransition();
  const [price, setPrice] = useState<string>(myQuote?.amount ? String(Math.round(Number(myQuote.amount))) : "");
  const router = useRouter();

  const decline = () =>
    startTransition(async () => {
      const result = await rejectRideAction(offer.bookingId);
      if (result.error) toast.error(result.error);
      else {
        toast.success(result.success ?? "Declined");
        router.refresh();
      }
    });

  const waiting = Boolean(myQuote);

  return (
    <div className="rounded-2xl border border-ink-100 bg-white p-4 shadow-soft">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[10.5px] font-semibold uppercase tracking-wider text-ink-400">{offer.bookingCode}</p>
          <p className="mt-0.5 text-[11px] text-ink-500">
            {offer.paymentMethod === "MPESA" ? "Pays in-app via M-Pesa" : "Pays you cash"}
            {offer.distanceKm ? ` · ${offer.distanceKm} km` : ""}
          </p>
        </div>
        <span className="rounded-full bg-volt-50 px-2.5 py-1 text-[10.5px] font-semibold text-volt-800 ring-1 ring-volt-200">
          {waiting ? "Price sent" : "New request"}
        </span>
      </div>

      <div className="mt-3 space-y-2">
        <div className="flex gap-2 rounded-xl bg-ink-50 p-2.5">
          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-volt-600" />
          <p className="text-[12px] font-medium text-ink-800">{offer.pickupLocation}</p>
        </div>
        <div className="flex gap-2 rounded-xl bg-ink-50 p-2.5">
          <Navigation className="mt-0.5 h-3.5 w-3.5 shrink-0 text-electric-600" />
          <p className="text-[12px] font-medium text-ink-800">{offer.destination}</p>
        </div>
        {offer.instructions ? <p className="text-[11px] italic text-ink-500">“{offer.instructions}”</p> : null}
      </div>

      {state.error ? <p className="mt-2 text-[11.5px] font-medium text-red-600">{state.error}</p> : null}
      {state.success ? <p className="mt-2 text-[11.5px] font-medium text-volt-700">{state.success}</p> : null}

      <form action={formAction} className="mt-3 space-y-2">
        <input type="hidden" name="bookingId" value={offer.bookingId} />
        <div className="flex items-end gap-2">
          <div className="flex-1">
            <Label htmlFor={`price-${offer.bookingId}`} className="text-[11px] text-ink-500">
              Your price (KES)
            </Label>
            <Input
              id={`price-${offer.bookingId}`}
              name="amount"
              inputMode="numeric"
              required
              value={price}
              onChange={(event) => setPrice(event.target.value.replace(/[^\d]/g, ""))}
              placeholder={`guide ${Math.round(Number(offer.fare))}`}
              className="mt-1 h-10 text-[14px] font-semibold tabular"
            />
          </div>
          <Button type="submit" variant="volt" className="h-10">
            {waiting ? "Update price" : "Send price"}
          </Button>
        </div>
        <div className="flex items-center justify-between">
          <p className="text-[10.5px] text-ink-400">Guide {formatKES(offer.fare)} · customer must agree</p>
          <button type="button" disabled={pending} onClick={decline} className="text-[11px] font-semibold text-ink-400">
            {pending ? "…" : "Decline"}
          </button>
        </div>
      </form>
    </div>
  );
}

export function TripControls({
  bookingId,
  status,
  estimatedFare,
  customerPhone,
  customerName,
}: {
  bookingId: string;
  status: string;
  estimatedFare: string;
  customerPhone: string;
  customerName: string;
}) {
  const [otpState, otpAction] = useActionState(startTripAction, initial);
  const [completeState, completeAction] = useActionState(completeTripAction, initial);
  const [cancelState, cancelAction] = useActionState(riderCancelAction, initial);
  const [pending, startTransition] = useTransition();
  const [reason, setReason] = useState("CUSTOMER_NOT_REACHABLE");
  const router = useRouter();

  const run = (action: () => Promise<ActionState>) =>
    startTransition(async () => {
      const result = await action();
      if (result.error) toast.error(result.error);
      else {
        toast.success(result.success ?? "Updated");
        router.refresh();
      }
    });

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <a
          href={`tel:${customerPhone}`}
          className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-xl border border-ink-200 bg-white text-[13px] font-semibold text-ink-900"
        >
          <Phone className="h-4 w-4" /> Call {customerName.split(" ")[0]}
        </a>
        <span className="inline-flex h-10 flex-1 items-center justify-center rounded-xl bg-ink-50 text-[11.5px] font-medium text-ink-500">
          {formatKenyanPhone(customerPhone)}
        </span>
      </div>

      {status === "RIDER_ASSIGNED" ? (
        <Button className="w-full" variant="electric" disabled={pending} onClick={() => run(() => markArrivingAction(bookingId))}>
          {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Navigation className="h-4 w-4" />} I am on the way
        </Button>
      ) : null}

      {status === "RIDER_ARRIVING" ? (
        <Button className="w-full" variant="electric" disabled={pending} onClick={() => run(() => markArrivedAction(bookingId))}>
          {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <MapPin className="h-4 w-4" />} I have arrived
        </Button>
      ) : null}

      {status === "RIDER_ARRIVED" ? (
        <form action={otpAction} className="space-y-2 rounded-2xl border border-electric-200 bg-electric-50 p-4">
          <input type="hidden" name="bookingId" value={bookingId} />
          <Label htmlFor="code" className="text-electric-900">Enter the customer&apos;s 4-digit pickup code</Label>
          <FormError message={otpState.error} />
          <div className="flex gap-2">
            <Input
              id="code"
              name="code"
              inputMode="numeric"
              maxLength={4}
              placeholder="0000"
              className="h-12 text-center font-display text-xl tracking-[0.5em] tabular"
              required
            />
            <Button type="submit" className="h-12" variant="electric">Start trip</Button>
          </div>
          <p className="text-[11px] text-electric-800/70">Never start a trip without verifying the code.</p>
        </form>
      ) : null}

      {status === "TRIP_STARTED" ? (
        <form action={completeAction} className="space-y-2 rounded-2xl border border-volt-200 bg-volt-50 p-4">
          <input type="hidden" name="bookingId" value={bookingId} />
          <input type="hidden" name="finalFare" value={estimatedFare} />
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[10.5px] font-semibold uppercase tracking-wider text-volt-800">Agreed fare</p>
              <p className="font-display text-xl font-extrabold tabular text-ink-950">{formatKES(estimatedFare)}</p>
            </div>
            <p className="max-w-[45%] text-right text-[10.5px] leading-snug text-volt-900/70">
              Fixed price the customer agreed to.
            </p>
          </div>
          <FormError message={completeState.error} />
          <Button type="submit" className="h-12 w-full" variant="volt">Complete trip</Button>
          {completeState.success ? <p className="text-[11.5px] font-medium text-volt-900">{completeState.success}</p> : null}
        </form>
      ) : null}

      {["RIDER_ASSIGNED", "RIDER_ARRIVING", "RIDER_ARRIVED"].includes(status) ? (
        <form
          action={cancelAction}
          className="space-y-2 rounded-2xl border border-ink-100 bg-white p-4"
        >
          <input type="hidden" name="bookingId" value={bookingId} />
          <input type="hidden" name="reason" value={reason} />
          <Label>Cancel this ride</Label>
          <FormError message={cancelState.error} />
          <Select value={reason} onValueChange={setReason}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="CUSTOMER_NOT_REACHABLE">Customer not reachable</SelectItem>
              <SelectItem value="CUSTOMER_NO_SHOW">Customer did not show up</SelectItem>
              <SelectItem value="MOTORCYCLE_BREAKDOWN">Motorcycle breakdown</SelectItem>
              <SelectItem value="UNSAFE_LOCATION">Unsafe location</SelectItem>
              <SelectItem value="WRONG_ADDRESS">Wrong address</SelectItem>
              <SelectItem value="OTHER">Other</SelectItem>
            </SelectContent>
          </Select>
          <Button type="submit" variant="outline" className="w-full text-red-600">Cancel ride</Button>
        </form>
      ) : null}
    </div>
  );
}
