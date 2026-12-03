"use server";

import { randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";

import { db } from "@/lib/db";
import { customerProfiles, users } from "@/lib/db/schema";
import { hashPassword } from "@/lib/auth/password";
import { clientContext } from "@/lib/auth/session";
import { guestToken, verifyGuestToken } from "@/lib/guest";
import { acceptQuote, createBooking, declineQuote, BookingError } from "@/lib/bookings/engine";
import { bookingQuotes, bookings } from "@/lib/db/schema";
import { POLICIES, rateLimit, rateLimitMessage } from "@/lib/rate-limit";
import { fullNameSchema, phoneSchema, rideTypes } from "@/lib/validation";
import { z } from "zod";
import type { ActionState } from "@/actions/types";

const guestSchema = z.object({
  fullName: fullNameSchema,
  phone: phoneSchema,
  pickupLocation: z.string().trim().min(4, "Where should the rider meet you?").max(200),
  destination: z.string().trim().min(4, "Where are you going?").max(200),
  rideType: z.enum(rideTypes).default("ELECTRIC"),
  distanceKm: z.union([z.literal(""), z.coerce.number().min(0.5).max(200)]).optional(),
  instructions: z.string().trim().max(300).optional(),
});

/**
 * Guest booking: no account needed. A lightweight customer record is created on
 * the phone number so the ride still has a real owner, history and rating target.
 * The guest can later claim the account through "forgot password".
 */
export async function createGuestBookingAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const context = await clientContext();
  const guard = rateLimit(`guest-book:${context.ip}`, 5, 10 * 60_000);
  if (!guard.ok) return { error: rateLimitMessage(guard) };

  const parsed = guestSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path.join(".") || "form";
      if (!fieldErrors[key]) fieldErrors[key] = issue.message;
    }
    return { fieldErrors };
  }

  const data = parsed.data;
  let redirectTo: string | null = null;

  try {
    const [existing] = await db
      .select({ id: users.id, role: users.role, status: users.status })
      .from(users)
      .where(eq(users.phone, data.phone))
      .limit(1);

    if (existing && existing.role !== "CUSTOMER") {
      return { error: "This number belongs to a staff or rider account. Sign in instead." };
    }
    if (existing && existing.status !== "ACTIVE") {
      return { error: "This account is suspended. Contact support." };
    }

    let customer: { id: string } | undefined = existing;

    if (!customer) {
      const [created] = await db
        .insert(users)
        .values({
          role: "CUSTOMER",
          fullName: data.fullName,
          phone: data.phone,
          passwordHash: await hashPassword(randomBytes(24).toString("hex")),
          status: "ACTIVE",
        })
        .returning({ id: users.id });
      await db.insert(customerProfiles).values({ userId: created.id });
      customer = created;
    }

    const result = await createBooking({
      customerId: customer.id,
      customerName: data.fullName,
      customerPhone: data.phone,
      pickupLocation: data.pickupLocation,
      destination: data.destination,
      instructions: data.instructions,
      rideType: data.rideType,
      paymentMethod: "CASH",
      distanceKm:
        data.distanceKm === "" || data.distanceKm === undefined ? null : Number(data.distanceKm),
    });

    redirectTo = `/ride/${result.bookingId}?k=${guestToken(result.bookingId)}`;
  } catch (error) {
    if (error instanceof BookingError) return { error: error.message };
    console.error("[guest booking]", error);
    return { error: "Could not create the ride. Please try again." };
  }

  redirect(redirectTo);
}


/**
 * Guests have no session, so the signed ride token is the credential.
 * The token is bound to the booking id, so it can only act on its own ride.
 */
export async function guestDecideQuoteAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const quoteId = String(formData.get("quoteId") ?? "");
  const token = String(formData.get("k") ?? "");
  const decision = String(formData.get("decision") ?? "accept");

  if (!quoteId) return { error: "Missing price." };

  const context = await clientContext();
  const guard = rateLimit(`guest-quote:${context.ip}`, 20, 10 * 60 * 1000);
  if (!guard.ok) return { error: rateLimitMessage(guard) };

  try {
    const [quote] = await db
      .select({ bookingId: bookingQuotes.bookingId })
      .from(bookingQuotes)
      .where(eq(bookingQuotes.id, quoteId))
      .limit(1);

    if (!quote || !verifyGuestToken(quote.bookingId, token)) {
      return { error: "This ride link is not valid any more." };
    }

    const [booking] = await db
      .select({ customerId: bookings.customerId })
      .from(bookings)
      .where(eq(bookings.id, quote.bookingId))
      .limit(1);

    if (!booking) return { error: "Ride not found." };

    if (decision === "decline") {
      await declineQuote(quoteId, booking.customerId);
      return { ok: true, success: "Price declined." };
    }

    await acceptQuote(quoteId, booking.customerId);
    return { ok: true, success: "Price agreed. Your rider is on the way." };
  } catch (error) {
    if (error instanceof BookingError) return { error: error.message };
    console.error("[guest quote]", error);
    return { error: "Could not update the ride. Please try again." };
  }
}
