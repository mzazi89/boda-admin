"use client";

import { useActionState, useMemo, useState } from "react";
import { ArrowRight, Banknote, Bike, MapPin, Navigation, Smartphone, Star } from "lucide-react";

import { createBookingAction } from "@/actions/booking.actions";
import type { ActionState } from "@/actions/types";
import { Field, FormError, SubmitButton } from "@/components/forms/form-parts";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { estimateFare, formatKES, RIDE_TYPE_DESCRIPTION, RIDE_TYPE_LABEL, type RideType } from "@/lib/money";
import { cn } from "@/lib/utils";

const initialState: ActionState = {};
const TYPES: RideType[] = ["ECONOMY", "COMFORT", "XL", "DELIVERY"];

export function BookingForm({
  baseFare,
  perKmFare,
  minimumFare,
  mpesaEnabled,
  cashEnabled,
  defaultPickup,
  customerPhone,
}: {
  baseFare: string;
  perKmFare: string;
  minimumFare: string;
  mpesaEnabled: boolean;
  cashEnabled: boolean;
  defaultPickup: string | null;
  customerPhone: string;
}) {
  const [state, formAction] = useActionState(createBookingAction, initialState);
  const [rideType, setRideType] = useState<RideType>("ECONOMY");
  const [distance, setDistance] = useState("");
  const [payment, setPayment] = useState<"MPESA" | "CASH">(mpesaEnabled ? "MPESA" : "CASH");

  const km = Number(distance);
  const fare = useMemo(
    () => estimateFare({ baseFare, perKmFare, minimumFare }, rideType, Number.isFinite(km) && km > 0 ? km : null),
    [baseFare, perKmFare, minimumFare, rideType, km],
  );

  return (
    <form action={formAction} className="space-y-5">
      <FormError message={state.error} />

      <div className="space-y-3 rounded-2xl border border-ink-100 bg-white p-4 shadow-soft">
        <Field label="Pickup point" htmlFor="pickupLocation" error={state.fieldErrors?.pickupLocation} required>
          <div className="relative">
            <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-volt-600" />
            <Input
              id="pickupLocation"
              name="pickupLocation"
              defaultValue={defaultPickup ?? ""}
              placeholder="e.g. Kenyatta Avenue, outside Bata shop"
              className="pl-9"
              required
            />
          </div>
        </Field>

        <Field label="Destination" htmlFor="destination" error={state.fieldErrors?.destination} required>
          <div className="relative">
            <Navigation className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-electric-600" />
            <Input id="destination" name="destination" placeholder="e.g. Westgate Mall, Westlands" className="pl-9" required />
          </div>
        </Field>

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Distance in km" htmlFor="distanceKm" hint="Optional" error={state.fieldErrors?.distanceKm}>
            <Input
              id="distanceKm"
              name="distanceKm"
              inputMode="decimal"
              placeholder="e.g. 4.2"
              value={distance}
              onChange={(event) => setDistance(event.target.value.replace(/[^\d.]/g, ""))}
            />
          </Field>
          <Field label="Instructions" htmlFor="instructions" hint="Optional" error={state.fieldErrors?.instructions}>
            <Input id="instructions" name="instructions" placeholder="Call when you arrive" />
          </Field>
        </div>
      </div>

      <div className="space-y-2">
        <Label>Ride type</Label>
        <input type="hidden" name="rideType" value={rideType} />
        <div className="grid gap-2 sm:grid-cols-2">
          {TYPES.map((type) => {
            const selected = rideType === type;
            return (
              <button
                key={type}
                type="button"
                onClick={() => setRideType(type)}
                className={cn(
                  "flex items-start gap-3 rounded-xl border p-3 text-left transition",
                  selected
                    ? "border-electric-500 bg-electric-50 ring-2 ring-electric-500/20"
                    : "border-ink-200 bg-white hover:border-ink-300",
                )}
              >
                <span
                  className={cn(
                    "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg",
                    selected ? "bg-electric-600 text-white" : "bg-ink-100 text-ink-500",
                  )}
                >
                  <Bike className="h-4 w-4" />
                </span>
                <span className="min-w-0">
                  <span className="block text-[13px] font-semibold text-ink-950">{RIDE_TYPE_LABEL[type]}</span>
                  <span className="mt-0.5 block text-[11px] leading-snug text-ink-500">
                    {RIDE_TYPE_DESCRIPTION[type]}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-2">
        <Label>Payment method</Label>
        <input type="hidden" name="paymentMethod" value={payment} />
        <div className="grid grid-cols-2 gap-2">
          {[
            { key: "MPESA" as const, label: "M-Pesa", icon: Smartphone, enabled: mpesaEnabled },
            { key: "CASH" as const, label: "Cash", icon: Banknote, enabled: cashEnabled },
          ].map((option) => (
            <button
              key={option.key}
              type="button"
              disabled={!option.enabled}
              onClick={() => setPayment(option.key)}
              className={cn(
                "flex items-center justify-center gap-2 rounded-xl border py-3 text-[13px] font-semibold transition disabled:opacity-40",
                payment === option.key
                  ? "border-ink-950 bg-ink-950 text-white"
                  : "border-ink-200 bg-white text-ink-700 hover:border-ink-300",
              )}
            >
              <option.icon className="h-4 w-4" /> {option.label}
            </button>
          ))}
        </div>
      </div>

      {payment === "MPESA" ? (
        <Field label="M-Pesa number" htmlFor="mpesaPhone" hint="Defaults to your account number">
          <Input id="mpesaPhone" name="mpesaPhone" inputMode="tel" defaultValue={customerPhone} />
        </Field>
      ) : null}

      <div className="rounded-2xl border border-ink-100 bg-ink-950 p-4 text-white">
        <div className="flex items-end justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-white/50">Estimated fare</p>
            <p className="mt-1 font-display text-3xl font-extrabold tabular">{formatKES(fare.total)}</p>
          </div>
          <div className="text-right text-[11px] leading-relaxed text-white/50">
            <p>Base {formatKES(fare.baseFare)}</p>
            {Number(fare.distanceCharge) > 0 ? <p>+ {formatKES(fare.distanceCharge)} distance</p> : null}
            {fare.rideTypeMultiplier !== 1 ? <p>× {fare.rideTypeMultiplier} {RIDE_TYPE_LABEL[rideType]}</p> : null}
            {fare.minimumApplied ? <p className="text-volt-400">minimum fare applied</p> : null}
          </div>
        </div>
        <p className="mt-2 flex items-center gap-1.5 text-[11px] text-white/40">
          <Star className="h-3 w-3" /> Final fare is confirmed with the rider before payment. No maps used.
        </p>
      </div>

      <SubmitButton size="xl" variant="electric" className="w-full">
        Confirm booking <ArrowRight className="h-4 w-4" />
      </SubmitButton>
    </form>
  );
}
