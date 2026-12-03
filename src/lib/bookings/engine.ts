import "server-only";

import { createHash, createHmac } from "node:crypto";
import { decryptSecret, encryptSecret, randomNumericCode } from "@/lib/crypto";
import { and, eq, inArray, isNull, ne, sql } from "drizzle-orm";

import { db, type Database } from "@/lib/db";
import {
  bookingOffers,
  bookingQuotes,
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

/**
 * Undoes commission that was earned when a rider accepted a ride that is now
 * cancelled before it started. Cash owes were added to the wallet, so they are
 * taken back and a reversal transaction is written for the audit trail.
 */
async function reverseCommission(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  booking: { id: string; bookingCode: string; riderId: string | null; paymentMethod: string; commissionAmount: string | null },
) {
  if (!booking.riderId || !booking.commissionAmount) return;
  const commission = money(booking.commissionAmount);
  if (toCents(commission) <= 0) return;

  if (booking.paymentMethod === "CASH") {
    await tx
      .update(riderWallets)
      .set({
        outstandingCommission: sql`greatest(${riderWallets.outstandingCommission} - ${commission}::numeric, 0)`,
        updatedAt: new Date(),
      })
      .where(eq(riderWallets.riderId, booking.riderId));
  }

  await tx.insert(transactions).values({
    userId: booking.riderId,
    bookingId: booking.id,
    type: "PLATFORM_COMMISSION",
    direction: "CREDIT",
    amount: commission,
    description: `Commission reversed — ${booking.bookingCode} cancelled`,
    reference: booking.bookingCode,
  });

  await tx
    .update(bookings)
    .set({ commissionAmount: "0", riderEarnings: "0", updatedAt: new Date() })
    .where(eq(bookings.id, booking.id));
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
          title: "New ride request",
          body: `${input.pickupLocation} → ${input.destination}. ${input.paymentMethod === "MPESA" ? "M-Pesa in-app" : "Cash to you"}. Send your price.`,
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
/*                         Rider-set price (quote flow)                       */
/* -------------------------------------------------------------------------- */

export const MIN_QUOTE = 20;
export const MAX_QUOTE = 100_000;
export const QUOTE_TTL_MINUTES = 20;

function validateQuoteAmount(amount: number) {
  if (!Number.isFinite(amount) || amount < MIN_QUOTE || amount > MAX_QUOTE) {
    throw new BookingError(`Enter a price between ${MIN_QUOTE} and ${MAX_QUOTE} KES.`, "BAD_QUOTE");
  }
  return money(amount);
}

/**
 * Blocks a rider from taking more work while their unpaid commission is at the
 * ceiling the owner configured (default KES 200).
 */
async function assertCommissionClear(tx: Tx, riderId: string) {
  const settings = await getSettings();
  const [wallet] = await tx
    .select({ outstanding: riderWallets.outstandingCommission })
    .from(riderWallets)
    .where(eq(riderWallets.riderId, riderId))
    .limit(1);

  const outstanding = Number(wallet?.outstanding ?? 0);
  const limit = Number(settings.maxOutstandingCommission ?? 200);
  if (outstanding >= limit) {
    throw new BookingError(
      `You have ${money(outstanding)} KES unpaid commission (limit ${money(limit)} KES). Clear it with support to keep riding.`,
      "COMMISSION_DUE",
    );
  }
}

export interface CreateQuoteInput {
  bookingId: string;
  riderId: string;
  amount: number;
  note?: string | null;
}

/** A rider names their price. The customer then accepts or declines it. */
export async function createQuote(input: CreateQuoteInput) {
  const amount = validateQuoteAmount(input.amount);
  const settings = await getSettings({ fresh: true });

  return db.transaction(async (tx) => {
    const [booking] = await tx
      .select()
      .from(bookings)
      .where(eq(bookings.id, input.bookingId))
      .for("update")
      .limit(1);

    if (!booking) throw new BookingError("Ride not found.", "NOT_FOUND");
    if (booking.status !== "SEARCHING" || booking.riderId) {
      throw new BookingError("This ride already has a rider.", "ALREADY_TAKEN");
    }

    const [profile] = await tx
      .select({ status: riderProfiles.status, availability: riderProfiles.availability })
      .from(riderProfiles)
      .where(eq(riderProfiles.userId, input.riderId))
      .limit(1);

    if (!profile || profile.status !== "APPROVED") {
      throw new BookingError("Your rider account is not approved yet.", "NOT_APPROVED");
    }
    if (profile.availability !== "ONLINE") {
      throw new BookingError("Go online before sending prices.", "OFFLINE");
    }

    const [busy] = await tx
      .select({ id: bookings.id })
      .from(bookings)
      .where(and(eq(bookings.riderId, input.riderId), inArray(bookings.status, ACTIVE_STATUSES)))
      .limit(1);

    if (busy) {
      throw new BookingError("Finish your current ride before quoting another.", "RIDER_BUSY");
    }

    await assertCommissionClear(tx, input.riderId);

    const expiresAt = new Date(Date.now() + QUOTE_TTL_MINUTES * 60 * 1000);

    const [quote] = await tx
      .insert(bookingQuotes)
      .values({
        bookingId: input.bookingId,
        riderId: input.riderId,
        amount,
        note: input.note?.trim() ? input.note.trim() : null,
        expiresAt,
      })
      .onConflictDoUpdate({
        target: [bookingQuotes.bookingId, bookingQuotes.riderId],
        set: {
          amount,
          note: input.note?.trim() ? input.note.trim() : null,
          status: "PENDING",
          expiresAt,
          respondedAt: null,
          updatedAt: new Date(),
        },
      })
      .returning();

    await tx
      .update(bookings)
      .set({ quoteCount: sql`${bookings.quoteCount} + 1`, updatedAt: new Date() })
      .where(eq(bookings.id, input.bookingId));

    await notify(
      {
        userId: booking.customerId,
        title: `Rider price: ${amount} KES`,
        body: `A rider offered ${amount} KES for ${booking.pickupLocation} → ${booking.destination}. Accept to confirm the ride.`,
        type: "RIDE_REQUEST",
        href: `/app/rides/${booking.id}`,
        data: { bookingId: booking.id, quoteId: quote.id },
      },
      tx as DbLike,
    );

    await logAudit(
      {
        actorId: input.riderId,
        actorRole: "RIDER",
        action: "QUOTE_SENT",
        entityType: "booking",
        entityId: input.bookingId,
        description: `Quoted ${amount} KES for ${booking.bookingCode}`,
        metadata: { amount },
      },
      tx as DbLike,
    );

    return { quoteId: quote.id, amount, settings: settings.commissionValue };
  });
}

/** Customer accepts a rider price. One winner, enforced by row locks. */
export async function acceptQuote(quoteId: string, customerId: string) {
  const settings = await getSettings({ fresh: true });

  return db.transaction(async (tx) => {
    const [quote] = await tx
      .select()
      .from(bookingQuotes)
      .where(eq(bookingQuotes.id, quoteId))
      .limit(1);

    if (!quote) throw new BookingError("That price is no longer available.", "QUOTE_GONE");

    const [booking] = await tx
      .select()
      .from(bookings)
      .where(eq(bookings.id, quote.bookingId))
      .for("update")
      .limit(1);

    if (!booking) throw new BookingError("Ride not found.", "NOT_FOUND");
    if (booking.customerId !== customerId) {
      throw new BookingError("This ride is not yours.", "FORBIDDEN");
    }
    if (booking.status !== "SEARCHING" || booking.riderId) {
      throw new BookingError("This ride already has a rider.", "ALREADY_TAKEN");
    }
    if (quote.status !== "PENDING" || quote.expiresAt.getTime() < Date.now()) {
      throw new BookingError("That price expired. Ask the rider to send a new one.", "QUOTE_EXPIRED");
    }

    const [riderBusy] = await tx
      .select({ id: bookings.id })
      .from(bookings)
      .where(and(eq(bookings.riderId, quote.riderId), inArray(bookings.status, ACTIVE_STATUSES)))
      .limit(1);

    if (riderBusy) {
      throw new BookingError("That rider just took another ride. Pick another price.", "RIDER_BUSY");
    }

    const [assigned] = await tx
      .update(bookings)
      .set({
        riderId: quote.riderId,
        status: "RIDER_ASSIGNED",
        agreedFare: quote.amount,
        acceptedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(and(eq(bookings.id, booking.id), eq(bookings.status, "SEARCHING"), isNull(bookings.riderId)))
      .returning();

    if (!assigned) throw new BookingError("Another price was accepted first.", "ALREADY_TAKEN");

    // Commission is earned the moment the rider takes the ride, not on completion.
    const split = splitCommission(quote.amount, settings.commissionType, settings.commissionValue);

    await tx
      .update(bookings)
      .set({ commissionAmount: split.commissionAmount, riderEarnings: split.riderEarnings, updatedAt: new Date() })
      .where(eq(bookings.id, booking.id));

    await tx.insert(riderWallets).values({ riderId: quote.riderId }).onConflictDoNothing();

    if (booking.paymentMethod === "CASH") {
      // The rider will hold the cash, so they owe the platform commission now.
      await tx
        .update(riderWallets)
        .set({
          outstandingCommission: sql`${riderWallets.outstandingCommission} + ${split.commissionAmount}::numeric`,
          updatedAt: new Date(),
        })
        .where(eq(riderWallets.riderId, quote.riderId));
    }

    await tx.insert(transactions).values({
      userId: quote.riderId,
      bookingId: booking.id,
      type: "PLATFORM_COMMISSION",
      direction: booking.paymentMethod === "CASH" ? "DEBIT" : "CREDIT",
      amount: split.commissionAmount,
      description:
        booking.paymentMethod === "CASH"
          ? `Commission owed on ${booking.bookingCode} (earned on accept)`
          : `Commission retained on ${booking.bookingCode} (earned on accept)`,
      reference: booking.bookingCode,
    });

    await tx
      .update(bookingQuotes)
      .set({ status: "ACCEPTED", respondedAt: new Date(), updatedAt: new Date() })
      .where(eq(bookingQuotes.id, quoteId));

    await tx
      .update(bookingQuotes)
      .set({ status: "DECLINED", respondedAt: new Date(), updatedAt: new Date() })
      .where(
        and(
          eq(bookingQuotes.bookingId, booking.id),
          ne(bookingQuotes.id, quoteId),
          eq(bookingQuotes.status, "PENDING"),
        ),
      );

    await tx
      .update(bookingOffers)
      .set({ status: "ACCEPTED", respondedAt: new Date() })
      .where(and(eq(bookingOffers.bookingId, booking.id), eq(bookingOffers.riderId, quote.riderId)));

    await tx
      .update(bookingOffers)
      .set({ status: "REJECTED", respondedAt: new Date() })
      .where(and(eq(bookingOffers.bookingId, booking.id), eq(bookingOffers.status, "PENDING")));

    await tx.insert(bookingStatusHistory).values({
      bookingId: booking.id,
      status: "RIDER_ASSIGNED",
      note: `Price agreed at ${money(quote.amount)} KES`,
      actorId: customerId,
      actorRole: "CUSTOMER",
    });

    await notify(
      {
        userId: quote.riderId,
        title: `Price accepted · ${money(quote.amount)} KES`,
        body: `${booking.pickupLocation} → ${booking.destination}. Head to the pickup point.`,
        type: "RIDE_ACCEPTED",
        href: `/rider/rides/${booking.id}`,
        data: { bookingId: booking.id },
      },
      tx as DbLike,
    );

    await notify(
      {
        userId: customerId,
        title: "Rider confirmed",
        body: `You agreed ${money(quote.amount)} KES. Your pickup code is ready in the ride screen.`,
        type: "RIDE_ACCEPTED",
        href: `/app/rides/${booking.id}`,
        data: { bookingId: booking.id },
      },
      tx as DbLike,
    );

    await logAudit(
      {
        actorId: customerId,
        actorRole: "CUSTOMER",
        action: "QUOTE_ACCEPTED",
        entityType: "booking",
        entityId: booking.id,
        description: `Agreed ${money(quote.amount)} KES with rider ${quote.riderId}`,
        metadata: { amount: quote.amount },
      },
      tx as DbLike,
    );

    return { bookingId: booking.id, riderId: quote.riderId, fare: quote.amount };
  });
}

/** Customer declines one price; the ride keeps collecting other prices. */
export async function declineQuote(quoteId: string, customerId: string) {
  return db.transaction(async (tx) => {
    const [quote] = await tx
      .select({ id: bookingQuotes.id, bookingId: bookingQuotes.bookingId, riderId: bookingQuotes.riderId })
      .from(bookingQuotes)
      .where(eq(bookingQuotes.id, quoteId))
      .limit(1);

    if (!quote) throw new BookingError("That price is no longer available.", "QUOTE_GONE");

    const [booking] = await tx
      .select({ customerId: bookings.customerId })
      .from(bookings)
      .where(eq(bookings.id, quote.bookingId))
      .limit(1);

    if (!booking || booking.customerId !== customerId) {
      throw new BookingError("This ride is not yours.", "FORBIDDEN");
    }

    await tx
      .update(bookingQuotes)
      .set({ status: "DECLINED", respondedAt: new Date(), updatedAt: new Date() })
      .where(eq(bookingQuotes.id, quoteId));

    await notify(
      {
        userId: quote.riderId,
        title: "Price declined",
        body: "The customer declined your price. You can send a new one while the ride is open.",
        type: "RIDE_REQUEST",
        href: "/rider/requests",
        data: { bookingId: quote.bookingId },
      },
      tx as DbLike,
    );

    return { bookingId: quote.bookingId };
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
        agreedFare: booking.agreedFare ?? booking.estimatedFare,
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

/**
 * Starts the trip. The old 4-digit pickup code was removed at the owner's
 * request, so the rider simply taps "Start trip" once the customer is aboard.
 */
export async function startTrip(bookingId: string, riderId: string) {
  return db.transaction(async (tx) => {
    const booking = await lockBookingForRider(tx, bookingId, riderId);

    if (booking.status === "TRIP_STARTED") {
      throw new BookingError("This trip has already started.", "ALREADY_STARTED");
    }
    if (booking.status === "TRIP_COMPLETED" || booking.status === "CANCELLED") {
      throw new BookingError("This ride is already closed.", "CLOSED");
    }
    if (booking.status === "RIDER_ASSIGNED" || booking.status === "SEARCHING") {
      throw new BookingError("Mark yourself arrived before starting the trip.", "NOT_ARRIVED");
    }

    const updated = await transition(
      tx,
      bookingId,
      booking.status as BookingStatus,
      "TRIP_STARTED",
      { startedAt: new Date() },
      "Trip started by rider",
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

    // The rider's accepted quote is the contract. It is never silently re-priced.
    const fare = booking.agreedFare ?? (finalFareInput && finalFareInput > 0 ? money(finalFareInput) : booking.estimatedFare);
    if (toCents(fare) <= 0) throw new BookingError("Fare must be greater than zero.", "BAD_FARE");

    // Commission was already accrued when the price was agreed. Only compute it
    // here as a fallback for rides assigned without a quote (manual admin assign).
    const accrued =
      booking.commissionAmount && Number(booking.commissionAmount) >= 0 && booking.riderEarnings
        ? {
            fare: money(fare),
            commissionAmount: money(booking.commissionAmount),
            riderEarnings: money(
              Math.max(toCents(fare) - toCents(booking.commissionAmount), 0) / 100,
            ),
          }
        : splitCommission(fare, settings.commissionType, settings.commissionValue);

    const split = accrued;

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

      await tx.insert(transactions).values({
        userId: booking.customerId,
        bookingId,
        type: "RIDE_PAYMENT",
        direction: "DEBIT",
        amount: split.fare,
        description: `Cash fare for ${booking.bookingCode}`,
        reference: booking.bookingCode,
      });

      await tx
        .insert(riderWallets)
        .values({ riderId, availableBalance: "0", lifetimeEarnings: "0" })
        .onConflictDoNothing();

      // Cash goes straight to the rider. Commission was already booked on accept,
      // so completion only records the lifetime earning.
      await tx
        .update(riderWallets)
        .set({
          lifetimeEarnings: sql`${riderWallets.lifetimeEarnings} + ${split.fare}::numeric`,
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

    await reverseCommission(tx, booking);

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

    await reverseCommission(tx, booking);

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
        sql`not exists (select 1 from bookings b2 where b2.rider_id = ${riderId} and b2.status in ('RIDER_ASSIGNED','RIDER_ARRIVING','RIDER_ARRIVED','TRIP_STARTED'))`,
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



