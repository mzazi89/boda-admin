"use client";

import { useActionState, useState } from "react";
import { Banknote, MapPin, Navigation, Smartphone, Zap } from "lucide-react";

import { createBookingAction } from "@/actions/booking.actions";
import { FormError } from "@/components/forms/form-parts";
import { SubmitButton } from "@/components/forms/form-parts";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RIDE_TYPE_LABEL, type RideType } from "@/lib/money";
import { cn } from "@/lib/utils";
import type { ActionState } from "@/actions/types";

const initialState: ActionState = {};
const TYPES: RideType[] = ["ELECTRIC", "NORMAL"];

export function BookingForm({
  mpesaEnabled,
  cashEnabled,
  defaultPickup,
}: {
  mpesaEnabled: boolean;
  cashEnabled: boolean;
  defaultPickup: string | null;
}) {
  const [state, formAction] = useActionState(createBookingAction, initialState);
  const [rideType, setRideType] = useState<RideType>("ELECTRIC");
  const [payment, setPayment] = useState<"MPESA" | "CASH">(mpesaEnabled ? "MPESA" : "CASH");

  return (
    <form action={formAction} className="space-y-3">
      <FormError message={state.error} />

      <div className="space-y-2.5 rounded-2xl border border-ink-100 bg-white p-4 shadow-soft">
        <div className="space-y-1">
          <Label htmlFor="pickupLocation" className="text-[11.5px] text-ink-500">Pickup</Label>
          <div className="relative">
            <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-volt-600" />
            <Input
              id="pickupLocation"
              name="pickupLocation"
              defaultValue={defaultPickup ?? ""}
              placeholder="Where should the rider meet you?"
              className="h-11 pl-9 text-[14px]"
              autoComplete="off"
              required
            />
          </div>
          {state.fieldErrors?.pickupLocation ? (
            <p className="text-[11px] text-red-600">{state.fieldErrors.pickupLocation}</p>
          ) : null}
        </div>

        <div className="space-y-1">
          <Label htmlFor="destination" className="text-[11.5px] text-ink-500">Destination</Label>
          <div className="relative">
            <Navigation className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-electric-600" />
            <Input
              id="destination"
              name="destination"
              placeholder="Where are you going?"
              className="h-11 pl-9 text-[14px]"
              autoComplete="off"
              required
            />
          </div>
          {state.fieldErrors?.destination ? (
            <p className="text-[11px] text-red-600">{state.fieldErrors.destination}</p>
          ) : null}
        </div>
      </div>

      <div className="rounded-2xl border border-ink-100 bg-white p-4 shadow-soft">
        <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-400">Bike</p>
        <div className="grid grid-cols-2 gap-2">
          {TYPES.map((type) => (
            <button
              key={type}
              type="button"
              onClick={() => setRideType(type)}
              className={cn(
                "flex items-center gap-2 rounded-xl border p-2.5 text-left transition",
                rideType === type
                  ? "border-ink-950 bg-ink-950 text-white"
                  : "border-ink-200 bg-white text-ink-700 hover:border-ink-300",
              )}
            >
              <Zap className={cn("h-4 w-4 shrink-0", rideType === type ? "text-volt-400" : type === "ELECTRIC" ? "text-volt-600" : "text-ink-400")} />
              <span className="min-w-0">
                <span className="block text-[12.5px] font-semibold leading-tight">{RIDE_TYPE_LABEL[type]}</span>
                <span className={cn("block text-[10px] leading-tight", rideType === type ? "text-white/55" : "text-ink-400")}>
                  {type === "ELECTRIC" ? "Quiet" : "Petrol"}
                </span>
              </span>
            </button>
          ))}
        </div>
        <input type="hidden" name="rideType" value={rideType} />
      </div>

      <div className="rounded-2xl border border-ink-100 bg-white p-4 shadow-soft">
        <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-400">Pay with</p>
        <div className="grid grid-cols-2 gap-2">
          {mpesaEnabled ? (
            <button
              type="button"
              onClick={() => setPayment("MPESA")}
              className={cn(
                "flex items-center justify-center gap-2 rounded-xl border p-2.5 text-[12.5px] font-semibold transition",
                payment === "MPESA" ? "border-electric-600 bg-electric-50 text-electric-800" : "border-ink-200 bg-white text-ink-600",
              )}
            >
              <Smartphone className="h-4 w-4" /> M-Pesa
            </button>
          ) : null}
          {cashEnabled ? (
            <button
              type="button"
              onClick={() => setPayment("CASH")}
              className={cn(
                "flex items-center justify-center gap-2 rounded-xl border p-2.5 text-[12.5px] font-semibold transition",
                payment === "CASH" ? "border-ink-950 bg-ink-950 text-white" : "border-ink-200 bg-white text-ink-600",
              )}
            >
              <Banknote className="h-4 w-4" /> Cash
            </button>
          ) : null}
        </div>
        <input type="hidden" name="paymentMethod" value={payment} />
        <p className="mt-2 text-[10.5px] leading-snug text-ink-400">
          Riders send their price. You agree it before the ride starts — {payment === "CASH" ? "cash goes to the rider." : "M-Pesa is charged in-app."}
        </p>
      </div>

      <SubmitButton size="xl" variant="electric" className="w-full">Request boda</SubmitButton>
    </form>
  );
}
