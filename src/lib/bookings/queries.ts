import "server-only";

import { and, count, desc, eq, gte, inArray, sql, type InferSelectModel } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";

import { db } from "@/lib/db";
import {
  bookingQuotes,
  bookingStatusHistory,
  bookings,
  customerProfiles,
  payments,
  riderDocuments,
  riderProfiles,
  riderWallets,
  rideOtp,
  transactions,
  users,
  withdrawals,
} from "@/lib/db/schema";
import { ACTIVE_STATUSES, type BookingStatus } from "@/lib/bookings/status";
import { nairobiStartOfDay, nairobiStartOfMonth, nairobiStartOfWeek } from "@/lib/utils";

const riderUser = alias(users, "rider_user");
const customerUser = alias(users, "customer_user");

export const bookingColumns = {
  id: bookings.id,
  bookingCode: bookings.bookingCode,
  customerId: bookings.customerId,
  riderId: bookings.riderId,
  rideType: bookings.rideType,
  pickupLocation: bookings.pickupLocation,
  destination: bookings.destination,
  instructions: bookings.instructions,
  distanceKm: bookings.distanceKm,
  estimatedMinutes: bookings.estimatedMinutes,
  paymentMethod: bookings.paymentMethod,
  status: bookings.status,
  estimatedFare: bookings.estimatedFare,
  agreedFare: bookings.agreedFare,
  quoteCount: bookings.quoteCount,
  finalFare: bookings.finalFare,
  commissionAmount: bookings.commissionAmount,
  riderEarnings: bookings.riderEarnings,
  cancellationFee: bookings.cancellationFee,
  cancellationReason: bookings.cancellationReason,
  cancelledBy: bookings.cancelledBy,
  acceptedAt: bookings.acceptedAt,
  arrivedAt: bookings.arrivedAt,
  startedAt: bookings.startedAt,
  completedAt: bookings.completedAt,
  cancelledAt: bookings.cancelledAt,
  customerConfirmedAt: bookings.customerConfirmedAt,
  otpVerifiedAt: bookings.otpVerifiedAt,
  createdAt: bookings.createdAt,
  updatedAt: bookings.updatedAt,
} as const;

export type RideRow = InferSelectModel<typeof bookings>;

export interface RideDetail extends RideRow {
  customer: { id: string; fullName: string; phone: string; avatarUrl: string | null };
  rider: {
    id: string;
    fullName: string;
    phone: string;
    avatarUrl: string | null;
    motorbikeRegNo: string;
    motorbikeModel: string | null;
    ratingAvg: string | null;
    completedTrips: number | null;
  } | null;
  payment: {
    id: string;
    status: string;
    method: string;
    amount: string;
    mpesaReceipt: string | null;
    checkoutRequestId: string | null;
    paidAt: Date | null;
    resultDesc: string | null;
  } | null;
  pickupCode: string | null;
  history: Array<{
    id: string;
    status: BookingStatus;
    note: string | null;
    createdAt: Date;
    actorRole: string | null;
  }>;
}

export async function getRideDetail(bookingId: string): Promise<RideDetail | null> {
  const [row] = await db
    .select({
      ...bookingColumns,
      customerName: customerUser.fullName,
      customerPhone: customerUser.phone,
      customerAvatar: customerUser.avatarUrl,
      riderName: riderUser.fullName,
      riderPhone: riderUser.phone,
      riderAvatar: riderUser.avatarUrl,
      motorbikeRegNo: riderProfiles.motorbikeRegNo,
      motorbikeModel: riderProfiles.motorbikeModel,
      ratingAvg: riderProfiles.ratingAvg,
      completedTrips: riderProfiles.completedTrips,
    })
    .from(bookings)
    .innerJoin(customerUser, eq(customerUser.id, bookings.customerId))
    .leftJoin(riderUser, eq(riderUser.id, bookings.riderId))
    .leftJoin(riderProfiles, eq(riderProfiles.userId, bookings.riderId))
    .where(eq(bookings.id, bookingId))
    .limit(1);

  if (!row) return null;

  const [payment] = await db
    .select({
      id: payments.id,
      status: payments.status,
      method: payments.method,
      amount: payments.amount,
      mpesaReceipt: payments.mpesaReceipt,
      checkoutRequestId: payments.checkoutRequestId,
      paidAt: payments.paidAt,
      resultDesc: payments.resultDesc,
    })
    .from(payments)
    .where(eq(payments.bookingId, bookingId))
    .orderBy(desc(payments.createdAt))
    .limit(1);

  const [otp] = await db
    .select({ codeCipher: rideOtp.codeCipher })
    .from(rideOtp)
    .where(eq(rideOtp.bookingId, bookingId))
    .limit(1);

  const history = await db
    .select({
      id: bookingStatusHistory.id,
      status: bookingStatusHistory.status,
      note: bookingStatusHistory.note,
      createdAt: bookingStatusHistory.createdAt,
      actorRole: bookingStatusHistory.actorRole,
    })
    .from(bookingStatusHistory)
    .where(eq(bookingStatusHistory.bookingId, bookingId))
    .orderBy(bookingStatusHistory.createdAt);

  return {
    id: row.id,
    bookingCode: row.bookingCode,
    customerId: row.customerId,
    riderId: row.riderId,
    rideType: row.rideType,
    pickupLocation: row.pickupLocation,
    destination: row.destination,
    instructions: row.instructions,
    distanceKm: row.distanceKm,
    estimatedMinutes: row.estimatedMinutes,
    paymentMethod: row.paymentMethod,
    status: row.status as BookingStatus,
    estimatedFare: row.estimatedFare,
    agreedFare: row.agreedFare,
    quoteCount: row.quoteCount,
    finalFare: row.finalFare,
    commissionAmount: row.commissionAmount,
    riderEarnings: row.riderEarnings,
    cancellationFee: row.cancellationFee,
    cancellationReason: row.cancellationReason,
    cancelledBy: row.cancelledBy,
    acceptedAt: row.acceptedAt,
    arrivedAt: row.arrivedAt,
    startedAt: row.startedAt,
    completedAt: row.completedAt,
    cancelledAt: row.cancelledAt,
    customerConfirmedAt: row.customerConfirmedAt,
    otpVerifiedAt: row.otpVerifiedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    customer: {
      id: row.customerId,
      fullName: row.customerName,
      phone: row.customerPhone,
      avatarUrl: row.customerAvatar,
    },
    rider: row.riderId
      ? {
          id: row.riderId,
          fullName: row.riderName ?? "Rider",
          phone: row.riderPhone ?? "",
          avatarUrl: row.riderAvatar ?? null,
          motorbikeRegNo: row.motorbikeRegNo ?? "—",
          motorbikeModel: row.motorbikeModel ?? null,
          ratingAvg: row.ratingAvg ?? null,
          completedTrips: row.completedTrips ?? 0,
        }
      : null,
    payment: payment ?? null,
    pickupCode: null,
    history: history.map((h) => ({ ...h, status: h.status as BookingStatus })),
  };
}

export async function listCustomerRides(
  customerId: string,
  options: { status?: BookingStatus | "ALL"; limit?: number } = {},
) {
  const { status = "ALL", limit = 50 } = options;
  const filters = [eq(bookings.customerId, customerId)];
  if (status === "ALL") {
    // everything
  } else if (status === "SEARCHING") {
    filters.push(inArray(bookings.status, ACTIVE_STATUSES));
  } else {
    filters.push(eq(bookings.status, status));
  }

  return db
    .select({
      ...bookingColumns,
      riderName: riderUser.fullName,
      riderPhone: riderUser.phone,
      motorbikeRegNo: riderProfiles.motorbikeRegNo,
    })
    .from(bookings)
    .leftJoin(riderUser, eq(riderUser.id, bookings.riderId))
    .leftJoin(riderProfiles, eq(riderProfiles.userId, bookings.riderId))
    .where(and(...filters))
    .orderBy(desc(bookings.createdAt))
    .limit(limit);
}

export async function getActiveCustomerRide(customerId: string) {
  const [row] = await db
    .select({ id: bookings.id, status: bookings.status, code: bookings.bookingCode })
    .from(bookings)
    .where(
      and(eq(bookings.customerId, customerId), inArray(bookings.status, ACTIVE_STATUSES)),
    )
    .orderBy(desc(bookings.createdAt))
    .limit(1);
  return row ?? null;
}

export async function getCustomerStats(customerId: string) {
  const [totals] = await db
    .select({
      totalRides: sql<number>`count(*) filter (where ${bookings.status} = 'TRIP_COMPLETED')::int`,
      cancelled: sql<number>`count(*) filter (where ${bookings.status} = 'CANCELLED')::int`,
      active: sql<number>`count(*) filter (where ${bookings.status} in ('SEARCHING','RIDER_ASSIGNED','RIDER_ARRIVING','RIDER_ARRIVED','TRIP_STARTED'))::int`,
      spend: sql<string>`coalesce(sum(${bookings.finalFare}) filter (where ${bookings.status} = 'TRIP_COMPLETED'), 0)::text`,
      lastRideAt: sql<Date | null>`max(${bookings.completedAt})`,
    })
    .from(bookings)
    .where(eq(bookings.customerId, customerId));

  const [profile] = await db
    .select({ ratingAvg: customerProfiles.ratingAvg })
    .from(customerProfiles)
    .where(eq(customerProfiles.userId, customerId))
    .limit(1);

  return {
    totalRides: totals?.totalRides ?? 0,
    cancelled: totals?.cancelled ?? 0,
    active: totals?.active ?? 0,
    spend: totals?.spend ?? "0",
    lastRideAt: totals?.lastRideAt ?? null,
    ratingAvg: profile?.ratingAvg ?? null,
  };
}

export async function listRiderRides(
  riderId: string,
  options: { status?: BookingStatus | "ALL"; limit?: number } = {},
) {
  const { status = "ALL", limit = 50 } = options;
  const filters = [eq(bookings.riderId, riderId)];
  if (status !== "ALL") filters.push(eq(bookings.status, status));

  return db
    .select({
      ...bookingColumns,
      customerName: customerUser.fullName,
      customerPhone: customerUser.phone,
    })
    .from(bookings)
    .innerJoin(customerUser, eq(customerUser.id, bookings.customerId))
    .where(and(...filters))
    .orderBy(desc(bookings.createdAt))
    .limit(limit);
}

export async function getActiveRiderRide(riderId: string) {
  const [row] = await db
    .select({ id: bookings.id, status: bookings.status, code: bookings.bookingCode })
    .from(bookings)
    .where(and(eq(bookings.riderId, riderId), inArray(bookings.status, ACTIVE_STATUSES)))
    .orderBy(desc(bookings.createdAt))
    .limit(1);
  return row ?? null;
}

export async function getRiderStats(riderId: string) {
  const dayStart = nairobiStartOfDay();
  const weekStart = nairobiStartOfWeek();
  const monthStart = nairobiStartOfMonth();

  const [totals] = await db
    .select({
      todayEarnings: sql<string>`coalesce(sum(${bookings.riderEarnings}) filter (where ${bookings.completedAt} >= ${dayStart.toISOString()}::timestamptz), 0)::text`,
      weekEarnings: sql<string>`coalesce(sum(${bookings.riderEarnings}) filter (where ${bookings.completedAt} >= ${weekStart.toISOString()}::timestamptz), 0)::text`,
      monthEarnings: sql<string>`coalesce(sum(${bookings.riderEarnings}) filter (where ${bookings.completedAt} >= ${monthStart.toISOString()}::timestamptz), 0)::text`,
      todayTrips: sql<number>`count(*) filter (where ${bookings.completedAt} >= ${dayStart.toISOString()}::timestamptz)::int`,
      totalTrips: sql<number>`count(*)::int`,
      cancelled: sql<number>`count(*) filter (where ${bookings.status} = 'CANCELLED')::int`,
      gross: sql<string>`coalesce(sum(${bookings.finalFare}), 0)::text`,
      commission: sql<string>`coalesce(sum(${bookings.commissionAmount}), 0)::text`,
      cashCommission: sql<string>`coalesce(sum(${bookings.commissionAmount}) filter (where ${bookings.paymentMethod} = 'CASH'), 0)::text`,
    })
    .from(bookings)
    .where(and(eq(bookings.riderId, riderId), eq(bookings.status, "TRIP_COMPLETED")));

  const [wallet] = await db
    .select()
    .from(riderWallets)
    .where(eq(riderWallets.riderId, riderId))
    .limit(1);

  const [profile] = await db
    .select()
    .from(riderProfiles)
    .where(eq(riderProfiles.userId, riderId))
    .limit(1);

  return {
    todayEarnings: totals?.todayEarnings ?? "0",
    weekEarnings: totals?.weekEarnings ?? "0",
    monthEarnings: totals?.monthEarnings ?? "0",
    todayTrips: totals?.todayTrips ?? 0,
    totalTrips: totals?.totalTrips ?? 0,
    cancelled: totals?.cancelled ?? 0,
    gross: totals?.gross ?? "0",
    commission: totals?.commission ?? "0",
    cashCommission: totals?.cashCommission ?? "0",
    wallet: wallet ?? null,
    profile: profile ?? null,
  };
}

export async function getRiderProfileBundle(riderId: string) {
  const [profile] = await db
    .select({
      id: riderProfiles.id,
      userId: riderProfiles.userId,
      nationalId: riderProfiles.nationalId,
      motorbikeRegNo: riderProfiles.motorbikeRegNo,
      motorbikeModel: riderProfiles.motorbikeModel,
      profilePhotoUrl: riderProfiles.profilePhotoUrl,
      serviceArea: riderProfiles.serviceArea,
      status: riderProfiles.status,
      availability: riderProfiles.availability,
      ratingAvg: riderProfiles.ratingAvg,
      ratingCount: riderProfiles.ratingCount,
      completedTrips: riderProfiles.completedTrips,
      rejectedReason: riderProfiles.rejectionReason,
      fullName: users.fullName,
      phone: users.phone,
      email: users.email,
    })
    .from(riderProfiles)
    .innerJoin(users, eq(users.id, riderProfiles.userId))
    .where(eq(riderProfiles.userId, riderId))
    .limit(1);

  if (!profile) return null;

  const documents = await db
    .select({
      id: riderDocuments.id,
      type: riderDocuments.type,
      fileUrl: riderDocuments.fileUrl,
      status: riderDocuments.status,
      reviewNotes: riderDocuments.reviewNotes,
      reviewedAt: riderDocuments.reviewedAt,
    })
    .from(riderDocuments)
    .where(eq(riderDocuments.riderId, profile.id));

  return { ...profile, documents };
}

export async function listRiderTransactions(riderId: string, limit = 25) {
  return db
    .select()
    .from(transactions)
    .where(eq(transactions.userId, riderId))
    .orderBy(desc(transactions.createdAt))
    .limit(limit);
}

export async function listRiderWithdrawals(riderId: string, limit = 20) {
  return db
    .select()
    .from(withdrawals)
    .where(eq(withdrawals.riderId, riderId))
    .orderBy(desc(withdrawals.requestedAt))
    .limit(limit);
}

export async function getRiderEarningsSeries(riderId: string, days = 7) {
  const since = new Date(nairobiStartOfDay().getTime() - (days - 1) * 86400000);
  const rows = await db
    .select({
      day: sql<string>`to_char(date_trunc('day', ${bookings.completedAt} at time zone 'Africa/Nairobi'), 'YYYY-MM-DD')`,
      earnings: sql<string>`coalesce(sum(${bookings.riderEarnings}), 0)::text`,
      trips: sql<number>`count(*)::int`,
    })
    .from(bookings)
    .where(
      and(
        eq(bookings.riderId, riderId),
        eq(bookings.status, "TRIP_COMPLETED"),
        gte(bookings.completedAt, since),
      ),
    )
    .groupBy(sql`1`)
    .orderBy(sql`1`);

  const map = new Map(rows.map((r) => [r.day, r]));
  return Array.from({ length: days }, (_, index) => {
    const date = new Date(since.getTime() + index * 86400000);
    const key = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Nairobi" }).format(date);
    const row = map.get(key);
    return {
      day: key,
      label: new Intl.DateTimeFormat("en-KE", { weekday: "short", timeZone: "Africa/Nairobi" }).format(date),
      earnings: Number(row?.earnings ?? 0),
      trips: row?.trips ?? 0,
    };
  });
}

export async function countPendingOffers(riderId: string) {
  const [row] = await db
    .select({ total: count() })
    .from(bookings)
    .where(eq(bookings.status, "SEARCHING"));
  return Number(row?.total ?? 0);
}


/* -------------------------------------------------------------------------- */
/*                             Rider-set price quotes                          */
/* -------------------------------------------------------------------------- */

export interface QuoteRow {
  id: string;
  bookingId: string;
  amount: string;
  note: string | null;
  status: string;
  expiresAt: Date;
  createdAt: Date;
  riderId: string;
  riderName: string;
  riderPhone: string;
  riderRating: string | null;
  riderTrips: number | null;
  motorbikeRegNo: string | null;
  riderAvatar: string | null;
}

/** Live prices a customer can accept for one ride. */
export async function listBookingQuotes(bookingId: string): Promise<QuoteRow[]> {
  const rows = await db
    .select({
      id: bookingQuotes.id,
      bookingId: bookingQuotes.bookingId,
      amount: bookingQuotes.amount,
      note: bookingQuotes.note,
      status: bookingQuotes.status,
      expiresAt: bookingQuotes.expiresAt,
      createdAt: bookingQuotes.createdAt,
      riderId: bookingQuotes.riderId,
      riderName: users.fullName,
      riderPhone: users.phone,
      riderRating: riderProfiles.ratingAvg,
      riderTrips: riderProfiles.completedTrips,
      motorbikeRegNo: riderProfiles.motorbikeRegNo,
      riderAvatar: riderProfiles.profilePhotoUrl,
    })
    .from(bookingQuotes)
    .innerJoin(users, eq(users.id, bookingQuotes.riderId))
    .leftJoin(riderProfiles, eq(riderProfiles.userId, bookingQuotes.riderId))
    .where(and(eq(bookingQuotes.bookingId, bookingId), eq(bookingQuotes.status, "PENDING")))
    .orderBy(bookingQuotes.amount);

  return rows.filter((row) => row.expiresAt.getTime() > Date.now());
}

/** The rider's own price on each open request. */
export async function listRiderQuotes(riderId: string) {
  return db
    .select({ bookingId: bookingQuotes.bookingId, amount: bookingQuotes.amount, status: bookingQuotes.status })
    .from(bookingQuotes)
    .where(and(eq(bookingQuotes.riderId, riderId), eq(bookingQuotes.status, "PENDING"), gte(bookingQuotes.expiresAt, new Date())));
}

/** Unpaid commission on cash rides. */
export async function getOutstandingCommission(riderId: string): Promise<string> {
  const [row] = await db
    .select({ amount: riderWallets.outstandingCommission })
    .from(riderWallets)
    .where(eq(riderWallets.riderId, riderId))
    .limit(1);
  return row?.amount ?? "0";
}
