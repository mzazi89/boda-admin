"use client";

import { useActionState, useState } from "react";
import { ArrowRight, Banknote, MapPin, Navigation, Zap } from "lucide-react";

import { createGuestBookingAction } from "@/actions/guest.actions";
import { FormError, SubmitButton } from "@/components/forms/form-parts";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RIDE_TYPE_LABEL, type RideType } from "@/lib/money";
import { cn } from "@/lib/utils";
import type { ActionState } from "@/actions/types";

const initial: ActionState = {};
const TYPES: RideType[] = ["ELECTRIC", "NORMAL"];

export function GuestBookingForm() {
  const [state, formAction] = useActionState(createGuestBookingAction, initial);
  const [rideType, setRideType] = useState<RideType>("ELECTRIC");

  return (
    <form action={formAction} className="space-y-2.5">
      <FormError message={state.error} />

      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-1">
          <Label htmlFor="fullName" className="text-[11px] text-ink-500">Your name</Label>
          <Input id="fullName" name="fullName" placeholder="Dominic" className="h-11 text-[14px]" autoComplete="name" required />
          {state.fieldErrors?.fullName ? <p className="text-[10.5px] text-red-600">{state.fieldErrors.fullName}</p> : null}
        </div>
        <div className="space-y-1">
          <Label htmlFor="phone" className="text-[11px] text-ink-500">Phone</Label>
          <Input id="phone" name="phone" placeholder="0712 345 678" inputMode="tel" className="h-11 text-[14px]" autoComplete="tel" required />
          {state.fieldErrors?.phone ? <p className="text-[10.5px] text-red-600">{state.fieldErrors.phone}</p> : null}
        </div>
      </div>

      <div className="space-y-1">
        <Label htmlFor="pickupLocation" className="text-[11px] text-ink-500">Pickup</Label>
        <div className="relative">
          <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-volt-600" />
          <Input id="pickupLocation" name="pickupLocation" placeholder="Where should the rider meet you?" className="h-11 pl-9 text-[14px]" autoComplete="off" required />
        </div>
        {state.fieldErrors?.pickupLocation ? <p className="text-[10.5px] text-red-600">{state.fieldErrors.pickupLocation}</p> : null}
      </div>

      <div className="space-y-1">
        <Label htmlFor="destination" className="text-[11px] text-ink-500">Destination</Label>
        <div className="relative">
          <Navigation className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-electric-600" />
          <Input id="destination" name="destination" placeholder="Where are you going?" className="h-11 pl-9 text-[14px]" autoComplete="off" required />
        </div>
        {state.fieldErrors?.destination ? <p className="text-[10.5px] text-red-600">{state.fieldErrors.destination}</p> : null}
      </div>

      <div className="grid grid-cols-2 gap-2">
        {TYPES.map((type) => (
          <button
            key={type}
            type="button"
            onClick={() => setRideType(type)}
            className={cn(
              "flex items-center justify-center gap-1.5 rounded-xl border p-2.5 text-[12px] font-semibold transition",
              rideType === type ? "border-ink-950 bg-ink-950 text-white" : "border-ink-200 bg-white text-ink-600",
            )}
          >
            <Zap className={cn("h-3.5 w-3.5", rideType === type ? "text-volt-400" : "text-ink-400")} />
            {RIDE_TYPE_LABEL[type]}
          </button>
        ))}
      </div>
      <input type="hidden" name="rideType" value={rideType} />
      <input type="hidden" name="paymentMethod" value="CASH" />

      <div className="flex items-center gap-1.5 rounded-xl bg-ink-50 px-3 py-2">
        <Banknote className="h-3.5 w-3.5 text-ink-500" />
        <p className="text-[10.5px] text-ink-600">Pay cash to the rider · the rider sends the price, you agree it</p>
      </div>

      <SubmitButton size="lg" variant="electric" className="w-full">
        Request boda <ArrowRight className="h-4 w-4" />
      </SubmitButton>

      <p className="text-center text-[10.5px] leading-relaxed text-ink-500">
        By requesting a ride you accept our{" "}
        <a href="/terms" target="_blank" rel="noreferrer" className="font-semibold text-electric-600 underline underline-offset-2">
          Terms of Service
        </a>{" "}
        and{" "}
        <a href="/privacy" target="_blank" rel="noreferrer" className="font-semibold text-electric-600 underline underline-offset-2">
          Privacy Policy
        </a>
        .
      </p>
    </form>
  );
}
