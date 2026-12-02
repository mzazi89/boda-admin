/**
 * Money helpers.
 *
 * Financial amounts are stored as PostgreSQL `numeric(12,2)` and travel through
 * the application as decimal strings to avoid IEEE-754 drift. Arithmetic is done
 * on integer cents and converted back to a 2dp string for persistence.
 */

export const CURRENCY = "KES";

export function toCents(value: string | number | null | undefined): number {
  if (value === null || value === undefined || value === "") return 0;
  const n = typeof value === "number" ? value : Number.parseFloat(value);
  if (!Number.isFinite(n)) return 0;
  return Math.round(n * 100);
}

export function fromCents(cents: number): string {
  return (cents / 100).toFixed(2);
}

export function toMoney(value: string | number | null | undefined): number {
  return toCents(value) / 100;
}

export function money(value: string | number | null | undefined): string {
  return fromCents(toCents(value));
}

export function addMoney(...values: Array<string | number | null | undefined>): string {
  return fromCents(values.reduce<number>((sum, v) => sum + toCents(v), 0));
}

export function subtractMoney(a: string | number, b: string | number): string {
  return fromCents(toCents(a) - toCents(b));
}

export function multiplyMoney(value: string | number, factor: number): string {
  return fromCents(Math.round(toCents(value) * factor));
}

export function maxMoney(a: string | number, b: string | number): string {
  return toCents(a) >= toCents(b) ? money(a) : money(b);
}

const kesFormatter = new Intl.NumberFormat("en-KE", {
  style: "currency",
  currency: "KES",
  currencyDisplay: "narrowSymbol",
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

const kesFormatterPrecise = new Intl.NumberFormat("en-KE", {
  style: "currency",
  currency: "KES",
  currencyDisplay: "narrowSymbol",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatKES(
  value: string | number | null | undefined,
  opts: { precise?: boolean } = {},
): string {
  const amount = toMoney(value);
  const formatted = opts.precise ? kesFormatterPrecise.format(amount) : kesFormatter.format(amount);
  return formatted.replace("KES", "KSh").replace(/\s+/g, " ").trim();
}

export function formatCompactKES(value: string | number | null | undefined): string {
  const amount = toMoney(value);
  if (Math.abs(amount) >= 1_000_000) return `KSh ${(amount / 1_000_000).toFixed(1)}M`;
  if (Math.abs(amount) >= 1_000) return `KSh ${(amount / 1_000).toFixed(1)}K`;
  return formatKES(amount);
}

export type RideType = "ECONOMY" | "COMFORT" | "XL" | "DELIVERY";

export const RIDE_TYPE_MULTIPLIER: Record<RideType, number> = {
  ECONOMY: 1,
  COMFORT: 1.35,
  XL: 1.7,
  DELIVERY: 1.15,
};

export const RIDE_TYPE_LABEL: Record<RideType, string> = {
  ECONOMY: "Boda Economy",
  COMFORT: "Boda Comfort",
  XL: "Boda XL",
  DELIVERY: "Send Package",
};

export const RIDE_TYPE_DESCRIPTION: Record<RideType, string> = {
  ECONOMY: "Everyday single-rider trips at the best price",
  COMFORT: "Newer bikes, helmet included, extra legroom",
  XL: "Larger bikes for two passengers or bulky luggage",
  DELIVERY: "Door-to-door parcel delivery by rider",
};

export interface FareRules {
  baseFare: string | number;
  perKmFare: string | number;
  minimumFare: string | number;
}

export interface FareBreakdown {
  baseFare: string;
  distanceCharge: string;
  rideTypeMultiplier: number;
  subtotal: string;
  minimumApplied: boolean;
  total: string;
  currency: string;
}

/**
 * Fare estimate.
 *
 * Distance is optional because the platform is intentionally map-free: riders and
 * customers type their locations. When distance is supplied (manually entered) the
 * per-kilometre rate applies, otherwise the base fare plus the ride-type multiplier
 * forms the estimate and the rider confirms the final fare on completion.
 */
export function estimateFare(
  rules: FareRules,
  rideType: RideType = "ECONOMY",
  distanceKm?: number | null,
): FareBreakdown {
  const base = toCents(rules.baseFare);
  const perKm = toCents(rules.perKmFare);
  const min = toCents(rules.minimumFare);
  const multiplier = RIDE_TYPE_MULTIPLIER[rideType] ?? 1;

  const distanceCharge = distanceKm && distanceKm > 0 ? Math.round(perKm * distanceKm) : 0;
  const subtotal = Math.round((base + distanceCharge) * multiplier);
  const minimumApplied = subtotal < min;
  const total = Math.max(subtotal, min);

  return {
    baseFare: fromCents(base),
    distanceCharge: fromCents(distanceCharge),
    rideTypeMultiplier: multiplier,
    subtotal: fromCents(subtotal),
    minimumApplied,
    total: fromCents(total),
    currency: CURRENCY,
  };
}

export type CommissionType = "PERCENTAGE" | "FIXED";

export interface CommissionSplit {
  fare: string;
  commissionType: CommissionType;
  commissionValue: string;
  commissionAmount: string;
  riderEarnings: string;
}

/**
 * Splits a fare into platform commission and rider earnings.
 * KES 200 at 15% -> platform KES 30.00, rider KES 170.00.
 */
export function splitCommission(
  fare: string | number,
  type: CommissionType,
  value: string | number,
): CommissionSplit {
  const fareCents = toCents(fare);
  let commissionCents: number;

  if (type === "PERCENTAGE") {
    const pct = Math.min(Math.max(toMoney(value), 0), 100);
    commissionCents = Math.round((fareCents * pct) / 100);
  } else {
    commissionCents = Math.min(Math.max(toCents(value), 0), fareCents);
  }

  return {
    fare: fromCents(fareCents),
    commissionType: type,
    commissionValue: money(value),
    commissionAmount: fromCents(commissionCents),
    riderEarnings: fromCents(fareCents - commissionCents),
  };
}

/** Kenyan MSISDN normalisation to 2547XXXXXXXX / 2541XXXXXXXX. */
export function normalizeKenyanPhone(input: string): string | null {
  const digits = (input || "").replace(/[^\d+]/g, "").replace(/^\+/, "");
  let value = digits;
  if (value.startsWith("254")) value = value.slice(3);
  else if (value.startsWith("0")) value = value.slice(1);
  else if (value.startsWith("7") || value.startsWith("1")) {
    // already local subscriber format
  }
  if (!/^[17]\d{8}$/.test(value)) return null;
  return `254${value}`;
}

export function formatKenyanPhone(input: string | null | undefined): string {
  if (!input) return "—";
  const normalized = normalizeKenyanPhone(input);
  if (!normalized) return input;
  const local = `0${normalized.slice(3)}`;
  return `${local.slice(0, 4)} ${local.slice(4, 7)} ${local.slice(7)}`;
}
