"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";

import { db } from "@/lib/db";
import { bookings, complaints, payments } from "@/lib/db/schema";
import { requireCustomer } from "@/lib/auth/session";
import { clientContext } from "@/lib/auth/session";
import { getSettings } from "@/lib/settings";
import { estimateFare, money } from "@/lib/money";
import { POLICIES, rateLimit, rateLimitMessage } from "@/lib/rate-limit";
import { fieldErrors, createBookingSchema, cancelBookingSchema, rateRideSchema, complaintSchema } from "@/lib/validation";
import {
  BookingError,
  acceptQuote,
  cancelBookingByCustomer,
  declineQuote,
  confirmTripCompletion,
  createBooking,
  rateBooking,
  regeneratePickupCode,
} from "@/lib/bookings/engine";
import { stkPush, isDarajaConfigured } from "@/lib/mpesa";
import { settleMpesaPayment } from "@/lib/payments";
import { notify } from "@/lib/notifications";
import { generateCode } from "@/lib/utils";
import type { ActionState } from "@/actions/types";

function handleError(error: unknown): ActionState {
  if (error instanceof BookingError) return { error: error.message };
  console.error("[booking action]", error);
  return { error: "Something went wrong. Please try again." };
}

export async function createBookingAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requireCustomer();
  const context = await clientContext();
  const guard = rateLimit(`book:${session.user.id}`, POLICIES.booking.limit, POLICIES.booking.windowMs);
  if (!guard.ok) return { error: rateLimitMessage(guard) };

  const parsed = createBookingSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };

  const data = parsed.data;
  const distanceKm =
    data.distanceKm === "" || data.distanceKm === undefined ? null : Number(data.distanceKm);

  let result: Awaited<ReturnType<typeof createBooking>>;
  try {
    result = await createBooking({
      customerId: session.user.id,
      customerName: session.user.fullName,
      customerPhone: session.user.phone,
      pickupLocation: data.pickupLocation,
      destination: data.destination,
      instructions: data.instructions,
      rideType: data.rideType,
      paymentMethod: data.paymentMethod,
      distanceKm,
    });
  } catch (error) {
    return handleError(error);
  }

  revalidatePath("/app");
  revalidatePath("/app/rides");
  redirect(`/app/rides/${result.bookingId}?new=1`);
}

export async function acceptQuoteAction(quoteId: string): Promise<ActionState> {
  const session = await requireCustomer();
  try {
    const result = await acceptQuote(quoteId, session.user.id);
    revalidatePath(`/app/rides/${result.bookingId}`);
    revalidatePath("/app");
    revalidatePath("/app/rides");
    return { ok: true, success: `Price agreed · ${money(result.fare)} KES. Your rider is on the way.` };
  } catch (error) {
    return handleError(error);
  }
}

export async function declineQuoteAction(quoteId: string): Promise<ActionState> {
  const session = await requireCustomer();
  try {
    const result = await declineQuote(quoteId, session.user.id);
    revalidatePath(`/app/rides/${result.bookingId}`);
    return { ok: true, success: "Price declined. We keep showing you other riders." };
  } catch (error) {
    return handleError(error);
  }
}

export async function cancelRideAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requireCustomer();
  const parsed = cancelBookingSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };

  try {
    const result = await cancelBookingByCustomer(
      parsed.data.bookingId,
      session.user.id,
      parsed.data.reason,
    );
    revalidatePath(`/app/rides/${parsed.data.bookingId}`);
    revalidatePath("/app");
    return {
      ok: true,
      success:
        result.fee === "0.00"
          ? "Ride cancelled. No cancellation fee was charged."
          : `Ride cancelled. A ${result.fee} KES cancellation fee applies because the rider was already on the way.`,
    };
  } catch (error) {
    return handleError(error);
  }
}

export async function confirmCompletionAction(bookingId: string): Promise<ActionState> {
  const session = await requireCustomer();
  try {
    await confirmTripCompletion(bookingId, session.user.id);
    revalidatePath(`/app/rides/${bookingId}`);
    return { ok: true, success: "Thanks for confirming your trip." };
  } catch (error) {
    return handleError(error);
  }
}

export async function rateRideAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requireCustomer();
  const parsed = rateRideSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };

  try {
    await rateBooking({
      bookingId: parsed.data.bookingId,
      raterId: session.user.id,
      raterRole: "CUSTOMER",
      stars: parsed.data.stars,
      comment: parsed.data.comment,
    });
    revalidatePath(`/app/rides/${parsed.data.bookingId}`);
    return { ok: true, success: "Rating submitted. Thank you!" };
  } catch (error) {
    return handleError(error);
  }
}

export async function refreshPickupCodeAction(bookingId: string): Promise<ActionState & { code?: string }> {
  const session = await requireCustomer();
  try {
    const code = await regeneratePickupCode(bookingId, session.user.id);
    revalidatePath(`/app/rides/${bookingId}`);
    return { ok: true, success: "New pickup code generated.", code };
  } catch (error) {
    return handleError(error);
  }
}

export async function submitComplaintAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requireCustomer();
  const parsed = complaintSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };

  const data = parsed.data;

  try {
    await db.insert(complaints).values({
      reference: generateCode("CP", 5),
      bookingId: data.bookingId ? data.bookingId : null,
      customerId: session.user.id,
      category: data.category,
      subject: data.subject,
      description: data.description,
      status: "OPEN",
      priority: data.category === "SAFETY" ? "URGENT" : "NORMAL",
    });

    await notify({
      userId: session.user.id,
      title: "Complaint received",
      body: "Our support team will review your complaint and respond within 24 hours.",
      type: "SYSTEM",
      href: "/app/support",
    });

    revalidatePath("/app/support");
    return { ok: true, success: "Complaint submitted. Our team will be in touch." };
  } catch (error) {
    return handleError(error);
  }
}

export async function payWithMpesaAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requireCustomer();
  const bookingId = String(formData.get("bookingId") ?? "");
  const phoneInput = String(formData.get("mpesaPhone") ?? session.user.phone);

  const guard = rateLimit(`pay:${session.user.id}`, 6, 5 * 60_000);
  if (!guard.ok) return { error: rateLimitMessage(guard) };

  const [booking] = await db
    .select()
    .from(bookings)
    .where(and(eq(bookings.id, bookingId), eq(bookings.customerId, session.user.id)))
    .limit(1);

  if (!booking) return { error: "Ride not found." };
  if (booking.status !== "TRIP_COMPLETED") {
    return { error: "Payment opens once the trip is completed." };
  }

  const amount = money(booking.finalFare ?? booking.estimatedFare);

  const [existing] = await db
    .select()
    .from(payments)
    .where(eq(payments.bookingId, bookingId))
    .orderBy(payments.createdAt)
    .limit(1);

  if (existing?.status === "PAID") {
    return { ok: true, success: "This ride is already paid." };
  }

  let paymentId = existing?.id;

  if (!paymentId) {
    const [created] = await db
      .insert(payments)
      .values({
        bookingId,
        method: "MPESA",
        status: "PROCESSING",
        amount,
        phone: phoneInput.replace(/[^\d+]/g, ""),
      })
      .returning({ id: payments.id });
    paymentId = created.id;
  }

  try {
    const result = await stkPush({
      phone: phoneInput,
      amount,
      accountReference: booking.bookingCode,
      description: `BodaGo ${booking.bookingCode}`,
    });

    await db
      .update(payments)
      .set({
        merchantRequestId: result.merchantRequestId,
        checkoutRequestId: result.checkoutRequestId,
        status: "PROCESSING",
        resultDesc: result.responseDescription,
        phone: phoneInput.replace(/[^\d+]/g, ""),
        updatedAt: new Date(),
      })
      .where(eq(payments.id, paymentId));

    revalidatePath(`/app/rides/${bookingId}`);

    if (result.simulated) {
      return {
        ok: true,
        info: result.customerMessage,
        data: { paymentId, simulated: true },
      };
    }

    return {
      ok: true,
      success: result.customerMessage,
      data: { paymentId, simulated: false },
    };
  } catch (error) {
    await db
      .update(payments)
      .set({
        status: "FAILED",
        resultDesc: error instanceof Error ? error.message : "STK push failed",
        updatedAt: new Date(),
      })
      .where(eq(payments.id, paymentId));

    revalidatePath(`/app/rides/${bookingId}`);
    return {
      error:
        error instanceof Error
          ? `M-Pesa request failed: ${error.message}`
          : "M-Pesa request failed. Try again or pay cash.",
    };
  }
}

/**
 * Development-only helper: completes the M-Pesa flow without Safaricom when no
 * Daraja credentials are configured. Refuses to run in production.
 */
export async function simulatePaymentAction(paymentId: string): Promise<ActionState> {
  const session = await requireCustomer();

  if (process.env.NODE_ENV === "production" || isDarajaConfigured()) {
    return { error: "Simulation is disabled for this environment." };
  }

  const [payment] = await db
    .select({ id: payments.id, bookingId: payments.bookingId })
    .from(payments)
    .where(eq(payments.id, paymentId))
    .limit(1);

  if (!payment) return { error: "Payment not found" };

  const [booking] = await db
    .select({ id: bookings.id, customerId: bookings.customerId })
    .from(bookings)
    .where(eq(bookings.id, payment.bookingId))
    .limit(1);

  if (!booking || booking.customerId !== session.user.id) {
    return { error: "Payment not found" };
  }

  const receipt = `SIM${Date.now().toString().slice(-8)}`;
  const result = await settleMpesaPayment({
    paymentId,
    receipt,
    resultDesc: "Simulated M-Pesa confirmation (development)",
    raw: { simulated: true },
  });

  if (!result.ok) return { error: result.message };

  revalidatePath(`/app/rides/${payment.bookingId}`);
  revalidatePath("/app/payments");
  return { ok: true, success: `Payment confirmed. Receipt ${receipt}.` };
}

export async function previewFareAction(input: {
  rideType: "ECONOMY" | "COMFORT" | "XL" | "DELIVERY";
  distanceKm?: number | null;
}) {
  const settings = await getSettings();
  return estimateFare(
    {
      baseFare: settings.baseFare,
      perKmFare: settings.perKmFare,
      minimumFare: settings.minimumFare,
    },
    input.rideType,
    input.distanceKm ?? null,
  );
}
