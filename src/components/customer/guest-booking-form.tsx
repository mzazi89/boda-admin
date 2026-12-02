"use client";

import { useActionState, useState } from "react";
import { ArrowRight, Banknote } from "lucide-react";

import { createGuestBookingAction } from "@/actions/guest.actions";
import type { ActionState } from "@/actions/types";
import { Field, FormError, SubmitButton } from "@/components/forms/form-parts";
import { Input } from "@/components/ui/input";
import { estimateFare, formatKES, RIDE_TYPE_LABEL, type RideType } from "@/lib/money";
import { cn } from "@/lib/utils";

const initial: ActionState = {};
const TYPES: RideType[] = ["ECONOMY", "COMFORT", "XL"];

export function GuestBookingForm({ baseFare, perKmFare, minimumFare }: { baseFare: string; perKmFare: string; minimumFare: string }) {
  const [state, action] = useActionState(createGuestBookingAction, initial);
  const [rideType, setRideType] = useState<RideType>("ECONOMY");
  const [distance, setDistance] = useState("");
  const km = Number(distance);
  const fare = estimateFare(
    { baseFare, perKmFare, minimumFare },
    rideType,
    Number.isFinite(km) && km > 0 ? km : null,
  );

  return (
    <form action={action} className="space-y-3">
      <FormError message={state.error} />

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Your name" htmlFor="fullName" error={state.fieldErrors?.fullName}>
          <Input id="fullName" name="fullName" placeholder="Wanjiku Kamau" autoComplete="name" required />
        </Field>
        <Field label="Phone (M-Pesa)" htmlFor="phone" error={state.fieldErrors?.phone}>
          <Input id="phone" name="phone" placeholder="0712 345 678" inputMode="tel" required />
        </Field>
      </div>

      <Field label="Pickup" htmlFor="pickupLocation" error={state.fieldErrors?.pickupLocation}>
        <Input id="pickupLocation" name="pickupLocation" placeholder="e.g. Kenyatta Avenue, outside Bata" required />
      </Field>
      <Field label="Destination" htmlFor="destination" error={state.fieldErrors?.destination}>
        <Input id="destination" name="destination" placeholder="e.g. Westgate Mall, Westlands" required />
      </Field>

      <div className="grid grid-cols-2 gap-3">
        <Field label="Distance (km)" htmlFor="distanceKm" hint="Optional">
          <Input id="distanceKm" name="distanceKm" inputMode="decimal" value={distance} onChange={(e) => setDistance(e.target.value.replace(/[^\d.]/g, ""))} placeholder="4.2" />
        </Field>
        <Field label="Note to rider" htmlFor="instructions" hint="Optional">
          <Input id="instructions" name="instructions" placeholder="Near the green gate" />
        </Field>
      </div>

      <input type="hidden" name="rideType" value={rideType} />
      <div className="grid grid-cols-3 gap-2">
        {TYPES.map((type) => (
          <button
            key={type}
            type="button"
            onClick={() => setRideType(type)}
            className={cn(
              "rounded-xl border py-2 text-[12px] font-semibold transition",
              rideType === type ? "border-ink-950 bg-ink-950 text-white" : "border-ink-200 bg-white text-ink-600",
            )}
          >
            {RIDE_TYPE_LABEL[type].replace("Boda ", "")}
          </button>
        ))}
      </div>

      <div className="flex items-center justify-between rounded-xl bg-ink-950 px-4 py-3 text-white">
        <span className="flex items-center gap-1.5 text-[12px] text-white/60"><Banknote className="h-3.5 w-3.5" /> Pay cash</span>
        <span className="font-display text-xl font-extrabold tabular">{formatKES(fare.total)}</span>
      </div>

      <SubmitButton size="lg" variant="electric" className="w-full">
        Request boda <ArrowRight className="h-4 w-4" />
      </SubmitButton>
    </form>
  );
}
