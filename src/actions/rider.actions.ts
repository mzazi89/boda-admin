"use server";

import { revalidatePath } from "next/cache";
import { and, eq, sql } from "drizzle-orm";

import { db } from "@/lib/db";
import {
  riderDocuments,
  riderProfiles,
  riderWallets,
  transactions,
  users,
  withdrawals,
} from "@/lib/db/schema";
import { requireRider } from "@/lib/auth/session";
import { payRiderCommission } from "@/lib/commission";
import { POLICIES, rateLimit, rateLimitMessage } from "@/lib/rate-limit";
import { fieldErrors, quoteSchema, riderCancelSchema, riderCompleteSchema, riderOtpSchema, riderProfileSchema, withdrawalRequestSchema } from "@/lib/validation";
import {
  BookingError,
  acceptBooking,
  createQuote,
  completeTrip,
  markRiderArrived,
  markRiderArriving,
  rateBooking,
  rejectBooking,
  riderCancelBooking,
  startTrip,
} from "@/lib/bookings/engine";
import { notify, notifyStaff } from "@/lib/notifications";
import { logAudit } from "@/lib/audit";
import { formatKenyanPhone, fromCents, money, toCents, toMoney } from "@/lib/money";
import { generateCode } from "@/lib/utils";
import type { ActionState } from "@/actions/types";

function handleError(error: unknown): ActionState {
  if (error instanceof BookingError) return { error: error.message };
  console.error("[rider action]", error);
  return { error: "Something went wrong. Please try again." };
}

async function assertApproved(riderId: string) {
  const [profile] = await db
    .select({ status: riderProfiles.status })
    .from(riderProfiles)
    .where(eq(riderProfiles.userId, riderId))
    .limit(1);
  if (!profile) throw new BookingError("Rider profile missing.", "NO_PROFILE");
  if (profile.status !== "APPROVED") {
    throw new BookingError("Your account is pending approval — you cannot accept rides yet.", "NOT_APPROVED");
  }
}

export async function setAvailabilityAction(
  availability: "ONLINE" | "OFFLINE",
): Promise<ActionState> {
  const session = await requireRider();
  try {
    await assertApproved(session.user.id);

    await db
      .update(riderProfiles)
      .set({
        availability,
        lastOnlineAt: availability === "ONLINE" ? new Date() : undefined,
        updatedAt: new Date(),
      })
      .where(eq(riderProfiles.userId, session.user.id));

    await logAudit({
      actorId: session.user.id,
      actorRole: "RIDER",
      action: availability === "ONLINE" ? "RIDER_ONLINE" : "RIDER_OFFLINE",
      entityType: "rider_profile",
      entityId: session.user.id,
      description: `Rider went ${availability.toLowerCase()}`,
    });

    revalidatePath("/rider");
    revalidatePath("/rider/requests");
    return {
      ok: true,
      success:
        availability === "ONLINE"
          ? "You are online. Ride requests will appear here."
          : "You are offline. You will not receive new requests.",
    };
  } catch (error) {
    return handleError(error);
  }
}

export async function quoteRideAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requireRider();
  const guard = rateLimit(`quote:${session.user.id}`, POLICIES.accept.limit, POLICIES.accept.windowMs);
  if (!guard.ok) return { error: rateLimitMessage(guard) };

  const parsed = quoteSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };

  try {
    const result = await createQuote({
      bookingId: parsed.data.bookingId,
      riderId: session.user.id,
      amount: parsed.data.amount,
      note: parsed.data.note || null,
    });
    revalidatePath("/rider");
    revalidatePath("/rider/requests");
    return {
      ok: true,
      success: `Price ${money(result.amount)} KES sent. Waiting for the customer to agree.`,
    };
  } catch (error) {
    revalidatePath("/rider/requests");
    return handleError(error);
  }
}

export async function acceptRideAction(bookingId: string): Promise<ActionState> {
  const session = await requireRider();
  const guard = rateLimit(`accept:${session.user.id}`, POLICIES.accept.limit, POLICIES.accept.windowMs);
  if (!guard.ok) return { error: rateLimitMessage(guard) };

  try {
    const result = await acceptBooking(bookingId, session.user.id);
    revalidatePath("/rider");
    revalidatePath("/rider/requests");
    revalidatePath(`/rider/rides/${bookingId}`);
    return {
      ok: true,
      success: `Ride ${result.bookingCode} accepted. Head to ${result.pickupLocation}.`,
      redirectTo: `/rider/rides/${bookingId}`,
    };
  } catch (error) {
    revalidatePath("/rider/requests");
    return handleError(error);
  }
}

export async function rejectRideAction(bookingId: string): Promise<ActionState> {
  const session = await requireRider();
  try {
    await rejectBooking(bookingId, session.user.id);
    revalidatePath("/rider/requests");
    return { ok: true, success: "Ride declined. It will not be offered to you again." };
  } catch (error) {
    return handleError(error);
  }
}

export async function markArrivingAction(bookingId: string): Promise<ActionState> {
  const session = await requireRider();
  try {
    await markRiderArriving(bookingId, session.user.id);
    revalidatePath(`/rider/rides/${bookingId}`);
    revalidatePath("/rider");
    return { ok: true, success: "Customer notified that you are on the way." };
  } catch (error) {
    return handleError(error);
  }
}

export async function markArrivedAction(bookingId: string): Promise<ActionState> {
  const session = await requireRider();
  try {
    await markRiderArrived(bookingId, session.user.id);
    revalidatePath(`/rider/rides/${bookingId}`);
    return { ok: true, success: "Marked as arrived. Start the trip when the customer is aboard." };
  } catch (error) {
    return handleError(error);
  }
}

export async function startTripAction(bookingId: string): Promise<ActionState> {
  const session = await requireRider();

  try {
    await startTrip(bookingId, session.user.id);
    revalidatePath(`/rider/rides/${bookingId}`);
    revalidatePath("/rider");
    return { ok: true, success: "Trip started — ride safe!" };
  } catch (error) {
    return handleError(error);
  }
}

export async function completeTripAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requireRider();
  const parsed = riderCompleteSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };

  try {
    const result = await completeTrip(
      parsed.data.bookingId,
      session.user.id,
      parsed.data.finalFare === "" ? null : Number(parsed.data.finalFare),
    );
    revalidatePath(`/rider/rides/${parsed.data.bookingId}`);
    revalidatePath("/rider");
    revalidatePath("/rider/earnings");
    return {
      ok: true,
      success: `Trip completed. Fare ${result.finalFare} KES · commission ${result.commission} KES · you earn ${result.riderEarnings} KES.`,
    };
  } catch (error) {
    return handleError(error);
  }
}

export async function riderCancelAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requireRider();
  const parsed = riderCancelSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };

  try {
    await riderCancelBooking(
      parsed.data.bookingId,
      session.user.id,
      parsed.data.reason,
      parsed.data.note,
    );
    revalidatePath(`/rider/rides/${parsed.data.bookingId}`);
    revalidatePath("/rider");
    return { ok: true, success: "Ride cancelled. The customer has been informed." };
  } catch (error) {
    return handleError(error);
  }
}

export async function rateCustomerAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requireRider();
  const bookingId = String(formData.get("bookingId") ?? "");
  const stars = Number(formData.get("stars") ?? 0);
  const comment = String(formData.get("comment") ?? "").trim();

  if (stars < 1 || stars > 5) return { error: "Choose between 1 and 5 stars." };

  try {
    await rateBooking({
      bookingId,
      raterId: session.user.id,
      raterRole: "RIDER",
      stars,
      comment,
    });
    revalidatePath(`/rider/rides/${bookingId}`);
    return { ok: true, success: "Thanks — your rating helps keep the platform safe." };
  } catch (error) {
    return handleError(error);
  }
}

/* -------------------------------------------------------------------------- */
/*                            Wallet & withdrawals                            */
/* -------------------------------------------------------------------------- */

export async function requestWithdrawalAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requireRider();
  const guard = rateLimit(`withdraw:${session.user.id}`, POLICIES.withdrawal.limit, POLICIES.withdrawal.windowMs);
  if (!guard.ok) return { error: rateLimitMessage(guard) };

  const parsed = withdrawalRequestSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };

  const requested = money(parsed.data.amount);

  try {
    const reference = generateCode("WD", 6);

    await db.transaction(async (tx) => {
      const [wallet] = await tx
        .select()
        .from(riderWallets)
        .where(eq(riderWallets.riderId, session.user.id))
        .for("update");

      if (!wallet) throw new BookingError("Wallet not found.", "NO_WALLET");

      if (toCents(requested) > toCents(wallet.availableBalance)) {
        throw new BookingError(
          `You can withdraw up to ${money(wallet.availableBalance)} KES.`,
          "INSUFFICIENT_BALANCE",
        );
      }

      // Unpaid commission on cash rides is cleared before money leaves the platform.
      const outstandingCents = toCents(wallet.outstandingCommission);
      const settledCents = Math.min(outstandingCents, toCents(requested));
      const netCents = toCents(requested) - settledCents;

      if (netCents <= 0) {
        throw new BookingError(
          `This amount only clears ${money(wallet.outstandingCommission)} KES commission. Request a larger amount to receive money.`,
          "COMMISSION_OFFSET",
        );
      }

      const [pending] = await tx
        .select({ count: sql<number>`count(*)::int` })
        .from(withdrawals)
        .where(and(eq(withdrawals.riderId, session.user.id), eq(withdrawals.status, "PENDING")));

      if ((pending?.count ?? 0) >= 2) {
        throw new BookingError("You already have withdrawal requests awaiting review.", "PENDING_EXISTS");
      }

      await tx
        .update(riderWallets)
        .set({
          availableBalance: sql`${riderWallets.availableBalance} - ${requested}::numeric`,
          pendingWithdrawal: sql`${riderWallets.pendingWithdrawal} + ${fromCents(netCents)}::numeric`,
          outstandingCommission: sql`${riderWallets.outstandingCommission} - ${fromCents(settledCents)}::numeric`,
          updatedAt: new Date(),
        })
        .where(eq(riderWallets.riderId, session.user.id));

      if (settledCents > 0) {
        await tx.insert(transactions).values({
          userId: session.user.id,
          type: "ADJUSTMENT",
          direction: "CREDIT",
          amount: fromCents(settledCents),
          description: "Unpaid commission cleared from payout",
          reference,
        });
      }

      await tx.insert(withdrawals).values({
        reference,
        riderId: session.user.id,
        amount: fromCents(netCents),
        method: "MPESA",
        destinationPhone: parsed.data.destinationPhone,
        status: "PENDING",
      });

      await notify(
        {
          userId: session.user.id,
          title: "Withdrawal requested",
          body: `${requested} KES to ${formatKenyanPhone(parsed.data.destinationPhone)} is pending finance approval.`,
          type: "WITHDRAWAL",
          href: "/rider/withdrawals",
        },
        tx,
      );
    });

    await notifyStaff(
      {
        title: "Withdrawal request",
        body: `${session.user.fullName} requested ${requested} KES to ${formatKenyanPhone(parsed.data.destinationPhone)}.`,
        type: "WITHDRAWAL",
        href: "/admin/withdrawals",
      },
      ["SUPER_ADMIN", "ADMIN", "FINANCE"],
    );

    await logAudit({
      actorId: session.user.id,
      actorRole: "RIDER",
      action: "WITHDRAWAL_REQUESTED",
      entityType: "withdrawal",
      entityId: reference,
      description: `Withdrawal of ${requested} KES requested`,
      metadata: { reference, phone: parsed.data.destinationPhone },
    });

    revalidatePath("/rider/earnings");
    revalidatePath("/rider/withdrawals");
    return {
      ok: true,
      success: `Withdrawal request of ${requested} KES submitted. Finance processes payouts within 24 hours.`,
    };
  } catch (error) {
    return handleError(error);
  }
}

/* -------------------------------------------------------------------------- */
/*                             Profile & documents                            */
/* -------------------------------------------------------------------------- */

export async function updateRiderProfileAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requireRider();
  const parsed = riderProfileSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };

  await db.transaction(async (tx) => {
    await tx
      .update(users)
      .set({
        fullName: parsed.data.fullName,
        email: parsed.data.email ?? null,
        avatarUrl: parsed.data.profilePhotoUrl || undefined,
        updatedAt: new Date(),
      })
      .where(eq(users.id, session.user.id));

    await tx
      .update(riderProfiles)
      .set({
        motorbikeModel: parsed.data.motorbikeModel || null,
        serviceArea: parsed.data.serviceArea || null,
        profilePhotoUrl: parsed.data.profilePhotoUrl || undefined,
        updatedAt: new Date(),
      })
      .where(eq(riderProfiles.userId, session.user.id));
  });

  revalidatePath("/rider/profile");
  return { ok: true, success: "Profile updated." };
}

export async function reuploadDocumentAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requireRider();
  const type = String(formData.get("type") ?? "");
  const fileUrl = String(formData.get("fileUrl") ?? "");
  const allowed = ["NATIONAL_ID", "DRIVING_LICENCE", "MOTORBIKE_PHOTO", "GOOD_CONDUCT"];

  if (!allowed.includes(type)) return { error: "Unknown document type." };
  if (!fileUrl) return { error: "Upload a file first." };

  const [profile] = await db
    .select({ id: riderProfiles.id, status: riderProfiles.status })
    .from(riderProfiles)
    .where(eq(riderProfiles.userId, session.user.id))
    .limit(1);

  if (!profile) return { error: "Rider profile not found." };

  await db
    .insert(riderDocuments)
    .values({
      riderId: profile.id,
      type: type as "NATIONAL_ID",
      fileUrl,
      fileName: type.toLowerCase(),
      status: "PENDING",
    })
    .onConflictDoUpdate({
      target: [riderDocuments.riderId, riderDocuments.type],
      set: {
        fileUrl,
        status: "PENDING",
        reviewNotes: null,
        reviewedAt: null,
        reviewedBy: null,
        updatedAt: new Date(),
      },
    });

  await notifyStaff(
    {
      title: "Document re-uploaded",
      body: `${session.user.fullName} uploaded a new ${type.replaceAll("_", " ").toLowerCase()}.`,
      type: "ACCOUNT",
      href: `/admin/riders/${session.user.id}`,
    },
    ["SUPER_ADMIN", "ADMIN", "SUPPORT"],
  );

  revalidatePath("/rider/documents");
  return { ok: true, success: "Document uploaded. Our team will re-verify it shortly." };
}

export async function toggleOnlineStateAction(current: "ONLINE" | "OFFLINE"): Promise<ActionState> {
  return setAvailabilityAction(current === "ONLINE" ? "OFFLINE" : "ONLINE");
}

export async function riderBalanceSummary(riderId: string) {
  const [wallet] = await db
    .select()
    .from(riderWallets)
    .where(eq(riderWallets.riderId, riderId))
    .limit(1);
  return {
    available: wallet?.availableBalance ?? "0",
    pending: wallet?.pendingWithdrawal ?? "0",
    lifetime: wallet?.lifetimeEarnings ?? "0",
    withdrawable: Math.max(0, toMoney(wallet?.availableBalance ?? "0")),
  };
}

/**
 * Starts an M-Pesa STK push so the rider can clear unpaid commission in-app.
 * The wallet is only reduced when Daraja confirms the payment.
 */
export async function payCommissionAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requireRider();
  const guard = rateLimit(`commission:${session.user.id}`, 5, 10 * 60_000);
  if (!guard.ok) return { error: rateLimitMessage(guard) };

  const phone = String(formData.get("phone") ?? session.user.phone);

  return payRiderCommission({ riderId: session.user.id, phone });
}
