export const BOOKING_STATUSES = [
  "SEARCHING",
  "RIDER_ASSIGNED",
  "RIDER_ARRIVING",
  "RIDER_ARRIVED",
  "TRIP_STARTED",
  "TRIP_COMPLETED",
  "CANCELLED",
] as const;

export type BookingStatus = (typeof BOOKING_STATUSES)[number];

export const ACTIVE_STATUSES: BookingStatus[] = [
  "SEARCHING",
  "RIDER_ASSIGNED",
  "RIDER_ARRIVING",
  "RIDER_ARRIVED",
  "TRIP_STARTED",
];

export const PRE_PICKUP_STATUSES: BookingStatus[] = [
  "SEARCHING",
  "RIDER_ASSIGNED",
  "RIDER_ARRIVING",
  "RIDER_ARRIVED",
];

export const STATUS_META: Record<
  BookingStatus,
  { label: string; short: string; description: string; tone: string; step: number }
> = {
  SEARCHING: {
    label: "Searching for rider",
    short: "Searching",
    description: "We are alerting approved riders near your pickup point.",
    tone: "bg-amber-100 text-amber-800 ring-amber-200",
    step: 0,
  },
  RIDER_ASSIGNED: {
    label: "Rider assigned",
    short: "Assigned",
    description: "A rider accepted your request and is preparing to ride.",
    tone: "bg-electric-100 text-electric-700 ring-electric-200",
    step: 1,
  },
  RIDER_ARRIVING: {
    label: "Rider arriving",
    short: "Arriving",
    description: "Your rider is on the way to the pickup point.",
    tone: "bg-electric-100 text-electric-700 ring-electric-200",
    step: 2,
  },
  RIDER_ARRIVED: {
    label: "Rider arrived",
    short: "Arrived",
    description: "Your rider is at the pickup point. Share your pickup code.",
    tone: "bg-indigo-100 text-indigo-700 ring-indigo-200",
    step: 3,
  },
  TRIP_STARTED: {
    label: "Trip started",
    short: "On trip",
    description: "You are on your way to the destination.",
    tone: "bg-volt-100 text-volt-800 ring-volt-200",
    step: 4,
  },
  TRIP_COMPLETED: {
    label: "Trip completed",
    short: "Completed",
    description: "Trip finished. Thanks for riding with us.",
    tone: "bg-ink-100 text-ink-800 ring-ink-200",
    step: 5,
  },
  CANCELLED: {
    label: "Cancelled",
    short: "Cancelled",
    description: "This ride was cancelled.",
    tone: "bg-red-100 text-red-700 ring-red-200",
    step: -1,
  },
};

/** Allowed status transitions. Enforced server-side on every mutation. */
export const TRANSITIONS: Record<BookingStatus, BookingStatus[]> = {
  SEARCHING: ["RIDER_ASSIGNED", "CANCELLED"],
  RIDER_ASSIGNED: ["RIDER_ARRIVING", "RIDER_ARRIVED", "CANCELLED"],
  RIDER_ARRIVING: ["RIDER_ARRIVED", "CANCELLED"],
  RIDER_ARRIVED: ["TRIP_STARTED", "CANCELLED"],
  TRIP_STARTED: ["TRIP_COMPLETED", "CANCELLED"],
  TRIP_COMPLETED: [],
  CANCELLED: [],
};

export function canTransition(from: BookingStatus, to: BookingStatus): boolean {
  return TRANSITIONS[from]?.includes(to) ?? false;
}

export function isActive(status: BookingStatus): boolean {
  return ACTIVE_STATUSES.includes(status);
}

export function isTerminal(status: BookingStatus): boolean {
  return status === "TRIP_COMPLETED" || status === "CANCELLED";
}

export const PAYMENT_METHOD_LABEL: Record<string, string> = {
  MPESA: "M-Pesa",
  CASH: "Cash",
};

export const PAYMENT_STATUS_META: Record<string, { label: string; tone: string }> = {
  PENDING: { label: "Pending", tone: "bg-amber-100 text-amber-800 ring-amber-200" },
  PROCESSING: { label: "Processing", tone: "bg-electric-100 text-electric-700 ring-electric-200" },
  PAID: { label: "Paid", tone: "bg-volt-100 text-volt-800 ring-volt-200" },
  FAILED: { label: "Failed", tone: "bg-red-100 text-red-700 ring-red-200" },
  REFUNDED: { label: "Refunded", tone: "bg-ink-100 text-ink-700 ring-ink-200" },
  CANCELLED: { label: "Cancelled", tone: "bg-ink-100 text-ink-600 ring-ink-200" },
};

export const WITHDRAWAL_STATUS_META: Record<string, { label: string; tone: string }> = {
  PENDING: { label: "Pending", tone: "bg-amber-100 text-amber-800 ring-amber-200" },
  APPROVED: { label: "Approved", tone: "bg-electric-100 text-electric-700 ring-electric-200" },
  PAID: { label: "Paid out", tone: "bg-volt-100 text-volt-800 ring-volt-200" },
  REJECTED: { label: "Rejected", tone: "bg-red-100 text-red-700 ring-red-200" },
};

export const RIDER_STATUS_META: Record<string, { label: string; tone: string }> = {
  PENDING: { label: "Pending review", tone: "bg-amber-100 text-amber-800 ring-amber-200" },
  APPROVED: { label: "Approved", tone: "bg-volt-100 text-volt-800 ring-volt-200" },
  REJECTED: { label: "Rejected", tone: "bg-red-100 text-red-700 ring-red-200" },
  SUSPENDED: { label: "Suspended", tone: "bg-red-100 text-red-700 ring-red-200" },
};
