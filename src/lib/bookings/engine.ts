import "server-only";

import { createHash, createHmac } from "node:crypto";
import { decryptSecret, encryptSecret, randomNumericCode } from "@/lib/crypto";
import { and, eq, inArray, isNull, ne, sql } from "drizzle-orm";

import { db, type Database } from "@/lib/db";
import {
  bookingOffers,
  bookingStatusHistory,
  bookings,
  payments,
  ratings,
  riderProfiles,
  riderWallets,
  rideOtp,
  transactions,
  users,
} from "@/lib/db/schema";
import { isWithinOperatingHours, getSettings } from "@/lib/settings";
import { estimateFare, splitCommission, money, toCents, fromCents, type RideType } from "@/lib/money";
import { notify, notifyMany, notifyStaff } from "@/lib/notifications";
import { logAudit } from "@/lib/audit";
import type { AppRole } from "@/lib/permissions";
import { ACTIVE_STATUSES, canTransition, type BookingStatus } from "@/lib/bookings/status";
import { generateCode } from "@/lib/utils";

type Tx = Parameters<Parameters<Database["transaction"]>[0]>[0];
type DbLike = Pick<Database, "insert" | "select" | "update">;

export class BookingError extends Error {
  code: string;
  constructor(message: string, code = "BOOKING_ERROR") {
    super(message);
    this.name = "BookingError";
    this.code = code;
  }
}

/* -------------------------------------------------------------------------- */
/*                                Pickup OTP                                  */
/* -------------------------------------------------------------------------- */

function otpSecret(): string {
  return process.env.AUTH_SECRET ?? "dev-only-otp-secret";
}

/**
 * Pickup codes are 4 random digits. Only a keyed hash is used for verification;
 * the plaintext is stored AES-GCM encrypted so the customer (and only the
 * customer) can reveal it in their ride screen.
 */
export function newPickupCode(): string {
  return randomNumericCode(4);
}

export function readPickupCode(cipher: string | null | undefined): string | null {
  if (!cipher) return null;
  return decryptSecret(cipher);
}

export function hashPickupCode(bookingId: string, code: string): string {
  return createHash("sha256").update(`${bookingId}:${code}:${otpSecret()}`).digest("hex");
}

/* -------------------------------------------------------------------------- */
/*                                Create ride                                 */
/* -------------------------------------------------------------------------- */

export interface CreateBookingInput {
  customerId: string;
  customerName: string;
  pickupLocation: string;
  destination: string;
  instructions?: string;
  rideType: RideType;
  paymentMethod: "MPESA" | "CASH";
  distanceKm?: number | null;
  customerPhone: string;
}

export interface CreateBookingResult {
  bookingId: string;
  bookingCode: string;
  fare: string;
  ridersNotified: number;
}

export async function createBooking(input: CreateBookingInput): Promise<CreateBookingResult> {
  const settings = await getSettings({ fresh: true });

  if (settings.paymentMethods.mpesa === false && input.paymentMethod === "MPESA") {
    throw new BookingError("M-Pesa is temporarily unavailable. Choose cash.", "PAYMENT_DISABLED");
  }
  if (settings.paymentMethods.cash === false && input.paymentMethod === "CASH") {
    throw new BookingError("Cash rides are temporarily unavailable. Choose M-Pesa.", "PAYMENT_DISABLED");
  }
  if (!isWithinOperatingHours(settings)) {
    throw new BookingError(
      `We are outside operating hours (${settings.operatingHours.open}–${settings.operatingHours.close} EAT).`,
      "CLOSED",
    );
  }

  const fare = estimateFare(
    {
      baseFare: settings.baseFare,
      perKmFare: settings.perKmFare,
      minimumFare: settings.minimumFare,
    },
    input.rideType,
    input.distanceKm ?? null,
  );

  return db.transaction(async (tx) => {
    const [existing] = await tx
      .select({ id: bookings.id, code: bookings.bookingCode })
      .from(bookings)
      .where(
        and(
          eq(bookings.customerId, input.customerId),
          inArray(bookings.status, ACTIVE_STATUSES),
        ),
      )
      .limit(1);

    if (existing) {
      throw new BookingError(
        `You already have an active ride (${existing.code}). Complete or cancel it first.`,
        "ACTIVE_RIDE_EXISTS",
      );
    }

    const bookingCode = generateCode("BK", 6);

    const [booking] = await tx
      .insert(bookings)
      .values({
        bookingCode,
        customerId: input.customerId,
        rideType: input.rideType,
        pickupLocation: input.pickupLocation,
        destination: input.destination,
        instructions: input.instructions || null,
        distanceKm: input.distanceKm ? String(input.distanceKm) : null,
        paymentMethod: input.paymentMethod,
        status: "SEARCHING",
        estimatedFare: fare.total,
      })
      .returning();

    const code = newPickupCode();
    await tx.insert(rideOtp).values({
      bookingId: booking.id,
      codeHash: hashPickupCode(booking.id, code),
      codeCipher: encryptSecret(code),
      expiresAt: new Date(Date.now() + 4 * 60 * 60 * 1000),
    });

    await tx.insert(bookingStatusHistory).values({
      bookingId: booking.id,
      status: "SEARCHING",
      note: `Requested ${input.rideType.toLowerCase()} ride · ${fare.total} KES estimate`,
      actorId: input.customerId,
      actorRole: "CUSTOMER",
    });

    // Offer to every approved, online rider. The offer rows are the audit trail
    // and the gate for acceptance.
    const eligibleRiders = await tx
      .select({ id: users.id })
      .from(riderProfiles)
      .innerJoin(users, eq(users.id, riderProfiles.userId))
      .where(
        and(
          eq(riderProfiles.status, "APPROVED"),
          eq(riderProfiles.availability, "ONLINE"),
          eq(users.status, "ACTIVE"),
        ),
      );

    if (eligibleRiders.length > 0) {
      await tx
        .insert(bookingOffers)
        .values(
          eligibleRiders.map((rider) => ({
            bookingId: booking.id,
            riderId: rider.id,
          })),
        )
        .onConflictDoNothing();

      await notifyMany(
        eligibleRiders.map((rider) => ({
          userId: rider.id,
          title: `New ride · ${money(fare.total)} KES`,
          body: `${input.pickupLocation} → ${input.destination}. ${input.paymentMethod === "MPESA" ? "M-Pesa" : "Cash"} payment.`,
          type: "RIDE_REQUEST" as const,
          href: `/rider/requests`,
          data: { bookingId: booking.id },
        })),
        tx as DbLike,
      );
    }

    await notify(
      {
        userId: input.customerId,
        title: "Searching for a rider",
        body:
          eligibleRiders.length > 0
            ? `${eligibleRiders.length} online rider${eligibleRiders.length === 1 ? "" : "s"} notified. Pickup code: ${code}.`
            : "No riders are online right now. We will keep looking — you can cancel any time for free.",
        type: "RIDE_REQUEST",
        href: `/app/rides/${booking.id}`,
      },
      tx as DbLike,
    );

    if (eligibleRiders.length === 0) {
      await notifyStaff(
        {
          title: "Ride with no online riders",
          body: `${input.pickupLocation} → ${input.destination} is searching with zero online riders.`,
          type: "RIDE_REQUEST",
          href: `/admin/bookings/${booking.id}`,
        },
        ["SUPER_ADMIN", "ADMIN", "SUPPORT"],
        tx as DbLike,
      );
    }

    return {
      bookingId: booking.id,
      bookingCode,
      fare: fare.total,
      ridersNotified: eligibleRiders.length,
    };
  });
}

/* -------------------------------------------------------------------------- */
/*                                   Accept                                   */
/* -------------------------------------------------------------------------- */

export interface AcceptResult {
  bookingId: string;
  bookingCode: string;
  customerName: string;
  customerPhone: string;
  pickupLocation: string;
  destination: string;
  fare: string;
  paymentMethod: string;
  instructions: string | null;
}

/**
 * Race-safe acceptance.
 *
 * The booking row is locked FOR UPDATE, the status is re-checked and the final
 * write is guarded by `status = 'SEARCHING' AND rider_id IS NULL`. Two riders
 * tapping at once therefore produce exactly one winner; the loser receives a
 * friendly "already taken" error. A partial unique index additionally guarantees
 * a rider can never hold two active rides, even across separate tables' writes.
 */
export async function acceptBooking(bookingId: string, riderId: string): Promise<AcceptResult> {
  return db.transaction(async (tx) => {
    const [booking] = await tx
      .select()
      .from(bookings)
      .where(eq(bookings.id, bookingId))
      .for("update");

    if (!booking) throw new BookingError("Ride not found", "NOT_FOUND");
    if (booking.status !== "SEARCHING") {
      throw new BookingError("Too late — another rider already accepted this ride.", "ALREADY_TAKEN");
    }

    const [profile] = await tx
      .select()
      .from(riderProfiles)
      .where(eq(riderProfiles.userId, riderId))
      .for("update");

    if (!profile) throw new BookingError("Rider profile not found", "NO_PROFILE");
    if (profile.status !== "APPROVED") {
      throw new BookingError("Your account is not approved to accept rides yet.", "NOT_APPROVED");
    }
    if (profile.availability !== "ONLINE") {
      throw new BookingError("Go online to accept rides.", "OFFLINE");
    }

    const [offer] = await tx
      .select()
      .from(bookingOffers)
      .where(and(eq(bookingOffers.bookingId, bookingId), eq(bookingOffers.riderId, riderId)))
      .limit(1);

    if (!offer) {
      throw new BookingError("This ride was not offered to you.", "NO_OFFER");
    }
    if (offer.status === "REJECTED") {
      throw new BookingError("You declined this ride. It cannot be re-accepted.", "REJECTED_BEFORE");
    }
    if (offer.status === "EXPIRED") {
      throw new BookingError("This offer has expired.", "OFFER_EXPIRED");
    }

    const [activeRide] = await tx
      .select({ id: bookings.id })
      .from(bookings)
      .where(
        and(
          eq(bookings.riderId, riderId),
          inArray(bookings.status, ACTIVE_STATUSES),
          ne(bookings.id, bookingId),
        ),
      )
      .limit(1);

    if (activeRide) {
      throw new BookingError(
        "You already have an active ride. Complete it before accepting another.",
        "ACTIVE_RIDE",
      );
    }

    const updated = await tx
      .update(bookings)
      .set({
        riderId,
        status: "RIDER_ASSIGNED",
        acceptedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(
        and(eq(bookings.id, bookingId), eq(bookings.status, "SEARCHING"), isNull(bookings.riderId)),
      )
      .returning();

    if (updated.length === 0) {
      throw new BookingError("Too late — another rider already accepted this ride.", "ALREADY_TAKEN");
    }

    await tx
      .update(bookingOffers)
      .set({ status: "ACCEPTED", respondedAt: new Date() })
      .where(and(eq(bookingOffers.bookingId, bookingId), eq(bookingOffers.riderId, riderId)));

    await tx
      .update(bookingOffers)
      .set({ status: "EXPIRED", respondedAt: new Date() })
      .where(and(eq(bookingOffers.bookingId, bookingId), eq(bookingOffers.status, "PENDING")));

    await tx.insert(bookingStatusHistory).values({
      bookingId,
      status: "RIDER_ASSIGNED",
      note: "Rider accepted the ride",
      actorId: riderId,
      actorRole: "RIDER",
    });

    await tx
      .insert(riderWallets)
      .values({ riderId })
      .onConflictDoNothing();

    const [riderUser] = await tx
      .select({ fullName: users.fullName, phone: users.phone })
      .from(users)
      .where(eq(users.id, riderId))
      .limit(1);

    const [customerUser] = await tx
      .select({ fullName: users.fullName, phone: users.phone })
      .from(users)
      .where(eq(users.id, booking.customerId))
      .limit(1);

    await notify(
      {
        userId: booking.customerId,
        title: "Rider on the way",
        body: `${riderUser?.fullName ?? "Your rider"} (${profile.motorbikeRegNo}) accepted your ride to ${booking.destination}.`,
        type: "RIDE_ACCEPTED",
        href: `/app/rides/${bookingId}`,
        data: { bookingId, riderId },
      },
      tx as DbLike,
    );

    await logAudit(
      {
        actorId: riderId,
        actorRole: "RIDER",
        action: "BOOKING_ACCEPTED",
        entityType: "booking",
        entityId: bookingId,
        description: `Rider accepted booking ${booking.bookingCode}`,
        metadata: { fare: booking.estimatedFare },
      },
      tx as DbLike,
    );

    return {
      bookingId,
      bookingCode: booking.bookingCode,
      customerName: customerUser?.fullName ?? "Customer",
      customerPhone: customerUser?.phone ?? "",
      pickupLocation: booking.pickupLocation,
      destination: booking.destination,
      fare: booking.estimatedFare,
      paymentMethod: booking.paymentMethod,
      instructions: booking.instructions,
    };
  });
}

export async function rejectBooking(bookingId: string, riderId: string): Promise<void> {
  await db.transaction(async (tx) => {
    const [offer] = await tx
      .select()
      .from(bookingOffers)
      .where(and(eq(bookingOffers.bookingId, bookingId), eq(bookingOffers.riderId, riderId)))
      .for("update");

    if (!offer) throw new BookingError("This ride was not offered to you.", "NO_OFFER");
    if (offer.status !== "PENDING") return;

    await tx
      .update(bookingOffers)
      .set({ status: "REJECTED", respondedAt: new Date() })
      .where(eq(bookingOffers.id, offer.id));
  });
}

/* -------------------------------------------------------------------------- */
/*                              Rider progression                             */
/* -------------------------------------------------------------------------- */

async function lockBookingForRider(tx: Tx, bookingId: string, riderId: string) {
  const [booking] = await tx
    .select()
    .from(bookings)
    .where(eq(bookings.id, bookingId))
    .for("update");

  if (!booking) throw new BookingError("Ride not found", "NOT_FOUND");
  if (booking.riderId !== riderId) {
    throw new BookingError("This ride is not assigned to you.", "FORBIDDEN");
  }
  return booking;
}

async function transition(
  tx: Tx,
  bookingId: string,
  from: BookingStatus,
  to: BookingStatus,
  patch: Partial<typeof bookings.$inferInsert>,
  note: string,
  actorId: string,
  actorRole: AppRole = "RIDER",
) {
  if (!canTransition(from, to)) {
    throw new BookingError(`Cannot move a ${from} ride to ${to}.`, "INVALID_TRANSITION");
  }

  const updated = await tx
    .update(bookings)
    .set({ ...patch, status: to, updatedAt: new Date() })
    .where(and(eq(bookings.id, bookingId), eq(bookings.status, from)))
    .returning();

  if (updated.length === 0) {
    throw new BookingError("This ride was updated elsewhere. Refresh and try again.", "CONFLICT");
  }

  await tx.insert(bookingStatusHistory).values({
    bookingId,
    status: to,
    note,
    actorId,
    actorRole,
  });

  return updated[0];
}

export async function markRiderArriving(bookingId: string, riderId: string) {
  return db.transaction(async (tx) => {
    const booking = await lockBookingForRider(tx, bookingId, riderId);
    const updated = await transition(
      tx,
      bookingId,
      booking.status as BookingStatus,
      "RIDER_ARRIVING",
      {},
      "Rider is on the way to the pickup point",
      riderId,
    );

    await notify(
      {
        userId: booking.customerId,
        title: "Rider arriving",
        body: "Your rider is heading to the pickup point now.",
        type: "RIDER_ARRIVING",
        href: `/app/rides/${bookingId}`,
      },
      tx as DbLike,
    );

    return updated;
  });
}

export async function markRiderArrived(bookingId: string, riderId: string) {
  return db.transaction(async (tx) => {
    const booking = await lockBookingForRider(tx, bookingId, riderId);

    if (booking.status === "RIDER_ASSIGNED") {
      await transition(
        tx,
        bookingId,
        "RIDER_ASSIGNED",
        "RIDER_ARRIVING",
        {},
        "Marked as arriving",
        riderId,
      );
    }

    const [current] = await tx.select().from(bookings).where(eq(bookings.id, bookingId)).limit(1);

    const updated = await transition(
      tx,
      bookingId,
      current.status as BookingStatus,
      "RIDER_ARRIVED",
      { arrivedAt: new Date() },
      "Rider arrived at the pickup point",
      riderId,
    );

    await notify(
      {
        userId: booking.customerId,
        title: "Your rider has arrived",
        body: "Share your 4-digit pickup code with the rider to start the trip.",
        type: "RIDER_ARRIVED",
        href: `/app/rides/${bookingId}`,
      },
      tx as DbLike,
    );

    return updated;
  });
}

export async function startTripWithOtp(bookingId: string, riderId: string, code: string) {
  return db.transaction(async (tx) => {
    const booking = await lockBookingForRider(tx, bookingId, riderId);

    if (booking.status === "TRIP_STARTED") {
      throw new BookingError("This trip has already started.", "ALREADY_STARTED");
    }
    if (booking.status === "TRIP_COMPLETED" || booking.status === "CANCELLED") {
      throw new BookingError("This ride is already closed.", "CLOSED");
    }

    const [otp] = await tx
      .select()
      .from(rideOtp)
      .where(eq(rideOtp.bookingId, bookingId))
      .for("update");

    if (!otp) throw new BookingError("Pickup code missing for this ride.", "NO_OTP");
    if (otp.verifiedAt) throw new BookingError("Pickup code already used.", "OTP_USED");
    if (otp.expiresAt.getTime() < Date.now()) {
      throw new BookingError("The pickup code expired. Ask the customer to refresh it.", "OTP_EXPIRED");
    }
    if (otp.attempts >= 5) {
      throw new BookingError("Too many incorrect attempts. Contact support.", "OTP_LOCKED");
    }

    const expected = hashPickupCode(bookingId, code);
    if (expected !== otp.codeHash) {
      await tx
        .update(rideOtp)
        .set({ attempts: otp.attempts + 1 })
        .where(eq(rideOtp.id, otp.id));
      throw new BookingError(
        `Incorrect pickup code. ${4 - otp.attempts} attempt${4 - otp.attempts === 1 ? "" : "s"} left.`,
        "OTP_INVALID",
      );
    }

    await tx
      .update(rideOtp)
      .set({ verifiedAt: new Date(), attempts: otp.attempts + 1 })
      .where(eq(rideOtp.id, otp.id));

    const updated = await transition(
      tx,
      bookingId,
      booking.status as BookingStatus,
      "TRIP_STARTED",
      { startedAt: new Date(), otpVerifiedAt: new Date() },
      "Pickup code verified — trip started",
      riderId,
    );

    await notify(
      {
        userId: booking.customerId,
        title: "Trip started",
        body: `You are on your way to ${booking.destination}.`,
        type: "RIDE_STARTED",
        href: `/app/rides/${bookingId}`,
      },
      tx as DbLike,
    );

    return updated;
  });
}

export interface CompleteResult {
  finalFare: string;
  commission: string;
  riderEarnings: string;
  paymentMethod: string;
  paymentStatus: string;
}

export async function completeTrip(
  bookingId: string,
  riderId: string,
  finalFareInput?: number | null,
): Promise<CompleteResult> {
  const settings = await getSettings({ fresh: true });

  return db.transaction(async (tx) => {
    const booking = await lockBookingForRider(tx, bookingId, riderId);

    if (booking.status === "TRIP_COMPLETED") {
      throw new BookingError("This trip is already completed.", "ALREADY_COMPLETED");
    }
    if (booking.status !== "TRIP_STARTED") {
      throw new BookingError("Start the trip before completing it.", "NOT_STARTED");
    }

    const fare = finalFareInput && finalFareInput > 0 ? money(finalFareInput) : booking.estimatedFare;
    if (toCents(fare) <= 0) throw new BookingError("Fare must be greater than zero.", "BAD_FARE");

    const split = splitCommission(fare, settings.commissionType, settings.commissionValue);

    const updated = await transition(
      tx,
      bookingId,
      "TRIP_STARTED",
      "TRIP_COMPLETED",
      {
        finalFare: split.fare,
        commissionAmount: split.commissionAmount,
        riderEarnings: split.riderEarnings,
        completedAt: new Date(),
      },
      `Trip completed · fare ${split.fare} KES · commission ${split.commissionAmount} KES`,
      riderId,
    );

    // Cash is collected directly by the rider, so the platform commission becomes
    // an outstanding balance on the rider wallet. M-Pesa settles through the
    // platform, so the rider's net earning is credited.
    let paymentStatus = "PENDING";

    const [existingPayment] = await tx
      .select()
      .from(payments)
      .where(eq(payments.bookingId, bookingId))
      .limit(1);

    if (booking.paymentMethod === "CASH") {
      paymentStatus = "PAID";
      if (existingPayment) {
        await tx
          .update(payments)
          .set({
            status: "PAID",
            amount: split.fare,
            paidAt: new Date(),
            resultDesc: "Cash collected by rider",
            updatedAt: new Date(),
          })
          .where(eq(payments.id, existingPayment.id));
      } else {
        await tx.insert(payments).values({
          bookingId,
          method: "CASH",
          status: "PAID",
          amount: split.fare,
          paidAt: new Date(),
          resultDesc: "Cash collected by rider",
        });
      }

      await tx.insert(transactions).values([
        {
          userId: booking.customerId,
          bookingId,
          type: "RIDE_PAYMENT",
          direction: "DEBIT",
          amount: split.fare,
          description: `Cash fare for ${booking.bookingCode}`,
          reference: booking.bookingCode,
        },
        {
          userId: riderId,
          bookingId,
          type: "PLATFORM_COMMISSION",
          direction: "DEBIT",
          amount: split.commissionAmount,
          description: `Commission owed on cash ride ${booking.bookingCode}`,
          reference: booking.bookingCode,
        },
      ]);

      await tx
        .update(riderWallets)
        .set({
          availableBalance: sql`${riderWallets.availableBalance} - ${split.commissionAmount}::numeric`,
          lifetimeEarnings: sql`${riderWallets.lifetimeEarnings} + ${split.riderEarnings}::numeric`,
          updatedAt: new Date(),
        })
        .where(eq(riderWallets.riderId, riderId));
    } else {
      if (existingPayment && existingPayment.status === "PAID") {
        paymentStatus = "PAID";
      } else if (!existingPayment) {
        await tx.insert(payments).values({
          bookingId,
          method: "MPESA",
          status: "PENDING",
          amount: split.fare,
          phone: null,
        });
      } else {
        await tx
          .update(payments)
          .set({ amount: split.fare, updatedAt: new Date() })
          .where(eq(payments.id, existingPayment.id));
      }
    }

    await tx
      .update(riderProfiles)
      .set({
        completedTrips: sql`${riderProfiles.completedTrips} + 1`,
        updatedAt: new Date(),
      })
      .where(eq(riderProfiles.userId, riderId));

    await tx
      .update(users)
      .set({ updatedAt: new Date() })
      .where(eq(users.id, booking.customerId));

    await notify(
      {
        userId: booking.customerId,
        title: "Trip completed",
        body:
          booking.paymentMethod === "CASH"
            ? `Fare ${split.fare} KES paid in cash. Please confirm your trip and rate your rider.`
            : `Fare ${split.fare} KES. Tap "Pay with M-Pesa" to settle and get your receipt.`,
        type: "RIDE_COMPLETED",
        href: `/app/rides/${bookingId}`,
        data: { bookingId, fare: split.fare },
      },
      tx as DbLike,
    );

    await notifyStaff(
      {
        title: "Trip completed",
        body: `${booking.bookingCode}: fare ${split.fare} KES, platform ${split.commissionAmount} KES.`,
        type: "RIDE_COMPLETED",
        href: `/admin/bookings/${bookingId}`,
      },
      ["SUPER_ADMIN", "ADMIN", "FINANCE"],
      tx as DbLike,
    );

    await logAudit(
      {
        actorId: riderId,
        actorRole: "RIDER",
        action: "BOOKING_COMPLETED",
        entityType: "booking",
        entityId: bookingId,
        description: `Trip ${booking.bookingCode} completed at ${split.fare} KES`,
        metadata: {
          fare: split.fare,
          commission: split.commissionAmount,
          riderEarnings: split.riderEarnings,
          method: booking.paymentMethod,
        },
      },
      tx as DbLike,
    );

    return {
      finalFare: split.fare,
      commission: split.commissionAmount,
      riderEarnings: split.riderEarnings,
      paymentMethod: booking.paymentMethod,
      paymentStatus,
    };
  });
}

export async function riderCancelBooking(
  bookingId: string,
  riderId: string,
  reason: string,
  note?: string,
) {
  return db.transaction(async (tx) => {
    const booking = await lockBookingForRider(tx, bookingId, riderId);

    if (booking.status === "TRIP_STARTED") {
      throw new BookingError(
        "A trip in progress cannot be cancelled here. Contact support immediately.",
        "TRIP_IN_PROGRESS",
      );
    }
    if (booking.status === "TRIP_COMPLETED" || booking.status === "CANCELLED") {
      throw new BookingError("This ride is already closed.", "CLOSED");
    }

    const updated = await transition(
      tx,
      bookingId,
      booking.status as BookingStatus,
      "CANCELLED",
      {
        cancelledAt: new Date(),
        cancelledBy: riderId,
        cancellationReason: note ? `${reason}: ${note}` : reason,
      },
      `Rider cancelled: ${reason}`,
      riderId,
    );

    await tx
      .update(riderProfiles)
      .set({ cancelledTrips: sql`${riderProfiles.cancelledTrips} + 1` })
      .where(eq(riderProfiles.userId, riderId));

    await notify(
      {
        userId: booking.customerId,
        title: "Ride cancelled by rider",
        body: `Your rider cancelled (${reason.replaceAll("_", " ").toLowerCase()}). Request another boda — no charge.`,
        type: "RIDE_CANCELLED",
        href: `/app/book`,
      },
      tx as DbLike,
    );

    await notifyStaff(
      {
        title: "Rider cancelled a ride",
        body: `${booking.bookingCode} cancelled by rider: ${reason}.`,
        type: "RIDE_CANCELLED",
        href: `/admin/bookings/${bookingId}`,
      },
      ["SUPER_ADMIN", "ADMIN", "SUPPORT"],
      tx as DbLike,
    );

    return updated;
  });
}

/* -------------------------------------------------------------------------- */
/*                              Customer actions                              */
/* -------------------------------------------------------------------------- */

export interface CancelResult {
  fee: string;
  refunded: boolean;
}

export async function cancelBookingByCustomer(
  bookingId: string,
  customerId: string,
  reason: string,
): Promise<CancelResult> {
  const settings = await getSettings({ fresh: true });

  return db.transaction(async (tx) => {
    const [booking] = await tx
      .select()
      .from(bookings)
      .where(eq(bookings.id, bookingId))
      .for("update");

    if (!booking) throw new BookingError("Ride not found", "NOT_FOUND");
    if (booking.customerId !== customerId) {
      throw new BookingError("This ride does not belong to you.", "FORBIDDEN");
    }
    if (booking.status === "TRIP_STARTED") {
      throw new BookingError(
        "The trip has started — it can no longer be cancelled from here.",
        "TRIP_STARTED",
      );
    }
    if (booking.status === "TRIP_COMPLETED" || booking.status === "CANCELLED") {
      throw new BookingError("This ride is already closed.", "CLOSED");
    }

    const assigned = Boolean(booking.acceptedAt);
    const acceptsAt = booking.acceptedAt?.getTime() ?? 0;
    const withinWindow =
      Date.now() - acceptsAt <= settings.cancellationWindowMinutes * 60 * 1000;

    const fee = assigned && !withinWindow ? settings.cancellationFee : "0.00";

    const updated = await tx
      .update(bookings)
      .set({
        status: "CANCELLED",
        cancelledAt: new Date(),
        cancelledBy: customerId,
        cancellationReason: reason,
        cancellationFee: fee,
        updatedAt: new Date(),
      })
      .where(and(eq(bookings.id, bookingId), inArray(bookings.status, ACTIVE_STATUSES)))
      .returning();

    if (updated.length === 0) {
      throw new BookingError("This ride was just updated. Refresh and try again.", "CONFLICT");
    }

    await tx.insert(bookingStatusHistory).values({
      bookingId,
      status: "CANCELLED",
      note: fee === "0.00" ? `Cancelled by customer: ${reason}` : `Cancelled by customer (fee ${fee} KES): ${reason}`,
      actorId: customerId,
      actorRole: "CUSTOMER",
    });

    await tx
      .update(bookingOffers)
      .set({ status: "EXPIRED", respondedAt: new Date() })
      .where(and(eq(bookingOffers.bookingId, bookingId), eq(bookingOffers.status, "PENDING")));

    // If money was already collected, record the refund (minus any fee).
    let refunded = false;
    const [payment] = await tx
      .select()
      .from(payments)
      .where(and(eq(payments.bookingId, bookingId), eq(payments.status, "PAID")))
      .limit(1);

    if (payment) {
      const refundAmount = fromCents(Math.max(0, toCents(payment.amount) - toCents(fee)));
      await tx
        .update(payments)
        .set({ status: "REFUNDED", refundedAt: new Date(), updatedAt: new Date() })
        .where(eq(payments.id, payment.id));

      if (toCents(refundAmount) > 0) {
        await tx.insert(transactions).values({
          userId: customerId,
          bookingId,
          paymentId: payment.id,
          type: "REFUND",
          direction: "CREDIT",
          amount: refundAmount,
          description: `Refund for cancelled ride ${booking.bookingCode}`,
          reference: booking.bookingCode,
        });
      }
      refunded = true;
    }

    if (booking.riderId) {
      await notify(
        {
          userId: booking.riderId,
          title: "Ride cancelled by customer",
          body: `${booking.bookingCode} was cancelled. You are free for other requests.`,
          type: "RIDE_CANCELLED",
          href: "/rider",
        },
        tx as DbLike,
      );
    }

    await logAudit(
      {
        actorId: customerId,
        actorRole: "CUSTOMER",
        action: "BOOKING_CANCELLED",
        entityType: "booking",
        entityId: bookingId,
        description: `Customer cancelled ${booking.bookingCode} (fee ${fee} KES)`,
        metadata: { reason, fee, refunded },
      },
      tx as DbLike,
    );

    return { fee, refunded };
  });
}

export async function confirmTripCompletion(bookingId: string, customerId: string) {
  return db.transaction(async (tx) => {
    const [booking] = await tx
      .select()
      .from(bookings)
      .where(eq(bookings.id, bookingId))
      .for("update");

    if (!booking) throw new BookingError("Ride not found", "NOT_FOUND");
    if (booking.customerId !== customerId) {
      throw new BookingError("This ride does not belong to you.", "FORBIDDEN");
    }
    if (booking.status !== "TRIP_COMPLETED") {
      throw new BookingError("The trip has not been completed yet.", "NOT_COMPLETED");
    }

    const [updated] = await tx
      .update(bookings)
      .set({ customerConfirmedAt: new Date(), updatedAt: new Date() })
      .where(eq(bookings.id, bookingId))
      .returning();

    await tx.insert(bookingStatusHistory).values({
      bookingId,
      status: "TRIP_COMPLETED",
      note: "Customer confirmed trip completion",
      actorId: customerId,
      actorRole: "CUSTOMER",
    });

    return updated;
  });
}

export async function rateBooking(input: {
  bookingId: string;
  raterId: string;
  raterRole: "CUSTOMER" | "RIDER";
  stars: number;
  comment?: string;
}) {
  return db.transaction(async (tx) => {
    const [booking] = await tx
      .select()
      .from(bookings)
      .where(eq(bookings.id, input.bookingId))
      .for("update");

    if (!booking) throw new BookingError("Ride not found", "NOT_FOUND");
    if (booking.status !== "TRIP_COMPLETED") {
      throw new BookingError("You can only rate a completed trip.", "NOT_COMPLETED");
    }

    const isCustomer = booking.customerId === input.raterId;
    const isRider = booking.riderId === input.raterId;
    if (!isCustomer && !isRider) throw new BookingError("You were not on this ride.", "FORBIDDEN");

    const rateeId = isCustomer ? booking.riderId : booking.customerId;
    if (!rateeId) throw new BookingError("The other party is missing for this ride.", "NO_RATEE");

    const [existing] = await tx
      .select({ id: ratings.id })
      .from(ratings)
      .where(and(eq(ratings.bookingId, input.bookingId), eq(ratings.raterId, input.raterId)))
      .limit(1);

    if (existing) throw new BookingError("You already rated this trip.", "ALREADY_RATED");

    await tx.insert(ratings).values({
      bookingId: input.bookingId,
      raterId: input.raterId,
      rateeId,
      raterRole: isCustomer ? "CUSTOMER" : "RIDER",
      stars: input.stars,
      comment: input.comment || null,
    });

    if (isCustomer) {
      const [agg] = await tx
        .select({
          avg: sql<string>`round(avg(${ratings.stars})::numeric, 2)`,
          count: sql<number>`count(*)::int`,
        })
        .from(ratings)
        .where(and(eq(ratings.rateeId, rateeId), eq(ratings.raterRole, "CUSTOMER")));

      await tx
        .update(riderProfiles)
        .set({
          ratingAvg: agg?.avg ?? "5.00",
          ratingCount: agg?.count ?? 0,
          updatedAt: new Date(),
        })
        .where(eq(riderProfiles.userId, rateeId));
    }

    await notify(
      {
        userId: rateeId,
        title: `New ${input.stars}-star rating`,
        body: input.comment?.trim()
          ? `"${input.comment.trim().slice(0, 120)}"`
          : "Thanks for riding with BodaGo.",
        type: "SYSTEM",
        href: isCustomer ? "/rider" : `/app/rides/${input.bookingId}`,
      },
      tx as DbLike,
    );

    return { ok: true };
  });
}

/* -------------------------------------------------------------------------- */
/*                              Rider offer feed                              */
/* -------------------------------------------------------------------------- */

export async function availableOffers(riderId: string) {
  return db
    .select({
      bookingId: bookings.id,
      bookingCode: bookings.bookingCode,
      pickupLocation: bookings.pickupLocation,
      destination: bookings.destination,
      instructions: bookings.instructions,
      fare: bookings.estimatedFare,
      paymentMethod: bookings.paymentMethod,
      rideType: bookings.rideType,
      distanceKm: bookings.distanceKm,
      createdAt: bookings.createdAt,
    })
    .from(bookingOffers)
    .innerJoin(bookings, eq(bookings.id, bookingOffers.bookingId))
    .where(
      and(
        eq(bookingOffers.riderId, riderId),
        eq(bookingOffers.status, "PENDING"),
        eq(bookings.status, "SEARCHING"),
      ),
    )
    .orderBy(bookings.createdAt);
}

export async function expireStaleOffers(bookingId: string): Promise<void> {
  await db
    .update(bookingOffers)
    .set({ status: "EXPIRED", respondedAt: new Date() })
    .where(and(eq(bookingOffers.bookingId, bookingId), eq(bookingOffers.status, "PENDING")));
}

export async function regeneratePickupCode(bookingId: string, customerId: string): Promise<string> {
  const [booking] = await db
    .select({ id: bookings.id, customerId: bookings.customerId, status: bookings.status })
    .from(bookings)
    .where(eq(bookings.id, bookingId))
    .limit(1);

  if (!booking || booking.customerId !== customerId) {
    throw new BookingError("Ride not found", "NOT_FOUND");
  }
  if (booking.status === "TRIP_STARTED" || booking.status === "TRIP_COMPLETED") {
    throw new BookingError("The pickup code is locked once the trip starts.", "LOCKED");
  }

  const code = newPickupCode();
  await db
    .update(rideOtp)
    .set({
      attempts: 0,
      verifiedAt: null,
      codeHash: hashPickupCode(bookingId, code),
      codeCipher: encryptSecret(code),
      expiresAt: new Date(Date.now() + 4 * 60 * 60 * 1000),
    })
    .where(eq(rideOtp.bookingId, bookingId));

  return code;
}


