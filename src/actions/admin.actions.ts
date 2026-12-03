"use server";

import { revalidatePath } from "next/cache";
import { and, eq, sql } from "drizzle-orm";

import { db } from "@/lib/db";
import {
  bookingOffers,
  bookingStatusHistory,
  bookings,
  complaints,
  platformSettings,
  riderDocuments,
  riderProfiles,
  riderWallets,
  staffProfiles,
  transactions,
  users,
  withdrawals,
} from "@/lib/db/schema";
import { requirePermission } from "@/lib/auth/session";
import { hashPassword } from "@/lib/auth/password";
import { PERMISSIONS } from "@/lib/permissions";
import { logAudit } from "@/lib/audit";
import { notify, notifyStaff } from "@/lib/notifications";
import { formatKenyanPhone, money } from "@/lib/money";
import { invalidateSettings, SETTINGS_ID } from "@/lib/settings";
import { fieldErrors } from "@/lib/validation";
import {
  adminCancelBookingSchema,
  approveRiderSchema,
  assignRiderSchema,
  complaintUpdateSchema,
  createStaffSchema,
  documentReviewSchema,
  platformSettingsSchema,
  suspendUserSchema,
  updateStaffSchema,
  withdrawalDecisionSchema,
} from "@/lib/validation";
import { BookingError } from "@/lib/bookings/engine";
import type { ActionState } from "@/actions/types";

function fail(error: unknown): ActionState {
  if (error instanceof BookingError) return { error: error.message };
  console.error("[admin action]", error);
  return { error: error instanceof Error ? error.message : "Action failed. Please try again." };
}

/* -------------------------------------------------------------------------- */
/*                              Rider management                              */
/* -------------------------------------------------------------------------- */

export async function reviewRiderAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requirePermission(PERMISSIONS.RIDERS_APPROVE);
  const parsed = approveRiderSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };

  const { riderId, decision, reason } = parsed.data;

  if (decision === "REJECTED" && !reason) {
    return { fieldErrors: { reason: "Tell the rider why the application was rejected." } };
  }

  try {
    const [profile] = await db
      .select({ id: riderProfiles.id, userId: riderProfiles.userId })
      .from(riderProfiles)
      .where(eq(riderProfiles.userId, riderId))
      .limit(1);

    if (!profile) return { error: "Rider not found." };

    await db.transaction(async (tx) => {
      await tx
        .update(riderProfiles)
        .set({
          status: decision,
          approvedAt: decision === "APPROVED" ? new Date() : null,
          approvedBy: session.user.id,
          rejectionReason: decision === "REJECTED" ? reason ?? null : null,
          availability: "OFFLINE",
          updatedAt: new Date(),
        })
        .where(eq(riderProfiles.userId, riderId));

      if (decision === "APPROVED") {
        await tx.insert(riderWallets).values({ riderId }).onConflictDoNothing();
      }

      await notify(
        {
          userId: riderId,
          title: decision === "APPROVED" ? "You are approved to ride" : "Application not approved",
          body:
            decision === "APPROVED"
              ? "Welcome to the fleet. Go online in your dashboard to start receiving ride requests."
              : `Reason: ${reason}. You can re-upload corrected documents and reply to support.`,
          type: "ACCOUNT",
          href: "/rider",
        },
        tx,
      );
    });

    await logAudit({
      actorId: session.user.id,
      actorRole: session.user.role,
      action: decision === "APPROVED" ? "RIDER_APPROVED" : "RIDER_REJECTED",
      entityType: "rider_profile",
      entityId: riderId,
      description: `Application ${decision.toLowerCase()}${reason ? `: ${reason}` : ""}`,
    });

    revalidatePath("/admin/riders");
    revalidatePath(`/admin/riders/${riderId}`);
    revalidatePath("/admin");
    return {
      ok: true,
      success: decision === "APPROVED" ? "Rider approved." : "Application rejected and rider notified.",
    };
  } catch (error) {
    return fail(error);
  }
}

export async function reviewDocumentAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requirePermission(PERMISSIONS.RIDERS_DOCUMENTS);
  const parsed = documentReviewSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };

  try {
    const [doc] = await db
      .select({ riderId: riderDocuments.riderId })
      .from(riderDocuments)
      .where(eq(riderDocuments.id, parsed.data.documentId))
      .limit(1);

    if (!doc) return { error: "Document not found." };

    await db
      .update(riderDocuments)
      .set({
        status: parsed.data.decision,
        reviewedBy: session.user.id,
        reviewedAt: new Date(),
        reviewNotes: parsed.data.notes ?? null,
        updatedAt: new Date(),
      })
      .where(eq(riderDocuments.id, parsed.data.documentId));

    await logAudit({
      actorId: session.user.id,
      actorRole: session.user.role,
      action: `DOCUMENT_${parsed.data.decision}`,
      entityType: "rider_document",
      entityId: parsed.data.documentId,
      description: `Document ${parsed.data.decision.toLowerCase()}${parsed.data.notes ? `: ${parsed.data.notes}` : ""}`,
    });

    revalidatePath("/admin/riders");
    return { ok: true, success: `Document marked ${parsed.data.decision.toLowerCase()}.` };
  } catch (error) {
    return fail(error);
  }
}

export async function updateRiderDetailsAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requirePermission(PERMISSIONS.RIDERS_MANAGE);
  const riderId = String(formData.get("riderId") ?? "");
  const motorbikeRegNo = String(formData.get("motorbikeRegNo") ?? "").trim().toUpperCase();
  const motorbikeModel = String(formData.get("motorbikeModel") ?? "").trim();
  const serviceArea = String(formData.get("serviceArea") ?? "").trim();
  const fullName = String(formData.get("fullName") ?? "").trim();

  if (!riderId) return { error: "Rider is required." };
  if (!motorbikeRegNo) return { fieldErrors: { motorbikeRegNo: "Registration is required." } };
  if (fullName.length < 3) return { fieldErrors: { fullName: "Enter the rider's full name." } };

  try {
    await db.transaction(async (tx) => {
      await tx
        .update(users)
        .set({ fullName, updatedAt: new Date() })
        .where(eq(users.id, riderId));

      await tx
        .update(riderProfiles)
        .set({
          motorbikeRegNo,
          motorbikeModel: motorbikeModel || null,
          serviceArea: serviceArea || null,
          updatedAt: new Date(),
        })
        .where(eq(riderProfiles.userId, riderId));
    });

    await logAudit({
      actorId: session.user.id,
      actorRole: session.user.role,
      action: "RIDER_UPDATED",
      entityType: "rider_profile",
      entityId: riderId,
      description: `Rider details updated (${motorbikeRegNo})`,
    });

    revalidatePath(`/admin/riders/${riderId}`);
    return { ok: true, success: "Rider details saved." };
  } catch (error) {
    return fail(error);
  }
}

export async function suspendAccountAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requirePermission(PERMISSIONS.CUSTOMERS_MANAGE);
  const parsed = suspendUserSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };

  if (parsed.data.userId === session.user.id) {
    return { error: "You cannot suspend your own account." };
  }

  try {
    const [target] = await db
      .select({ id: users.id, role: users.role, fullName: users.fullName })
      .from(users)
      .where(eq(users.id, parsed.data.userId))
      .limit(1);

    if (!target) return { error: "Account not found." };

    await db.transaction(async (tx) => {
      await tx
        .update(users)
        .set({ status: "SUSPENDED", updatedAt: new Date() })
        .where(eq(users.id, target.id));

      if (target.role === "RIDER") {
        await tx
          .update(riderProfiles)
          .set({ status: "SUSPENDED", availability: "OFFLINE", updatedAt: new Date() })
          .where(eq(riderProfiles.userId, target.id));
      }

      await notify(
        {
          userId: target.id,
          title: "Account suspended",
          body: `Reason: ${parsed.data.reason}. Contact support on 0700 112 233 to appeal.`,
          type: "ACCOUNT",
        },
        tx,
      );
    });

    await logAudit({
      actorId: session.user.id,
      actorRole: session.user.role,
      action: "ACCOUNT_SUSPENDED",
      entityType: "user",
      entityId: target.id,
      description: `Suspended ${target.fullName} (${target.role}): ${parsed.data.reason}`,
      metadata: { reason: parsed.data.reason },
    });

    revalidatePath("/admin/customers");
    revalidatePath("/admin/riders");
    return { ok: true, success: "Account suspended and signed out." };
  } catch (error) {
    return fail(error);
  }
}

export async function reactivateAccountAction(userId: string): Promise<ActionState> {
  const session = await requirePermission(PERMISSIONS.CUSTOMERS_MANAGE);

  try {
    const [target] = await db
      .select({ id: users.id, role: users.role, fullName: users.fullName })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (!target) return { error: "Account not found." };

    await db.transaction(async (tx) => {
      await tx
        .update(users)
        .set({ status: "ACTIVE", updatedAt: new Date() })
        .where(eq(users.id, userId));

      if (target.role === "RIDER") {
        await tx
          .update(riderProfiles)
          .set({ status: "APPROVED", updatedAt: new Date() })
          .where(eq(riderProfiles.userId, userId));
      }

      await notify(
        {
          userId,
          title: "Account reactivated",
          body: "Your account is active again. Welcome back.",
          type: "ACCOUNT",
        },
        tx,
      );
    });

    await logAudit({
      actorId: session.user.id,
      actorRole: session.user.role,
      action: "ACCOUNT_REACTIVATED",
      entityType: "user",
      entityId: userId,
      description: `Reactivated ${target.fullName}`,
    });

    revalidatePath("/admin/customers");
    revalidatePath("/admin/riders");
    return { ok: true, success: "Account reactivated." };
  } catch (error) {
    return fail(error);
  }
}

/* -------------------------------------------------------------------------- */
/*                             Booking management                             */
/* -------------------------------------------------------------------------- */

export async function assignRiderAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requirePermission(PERMISSIONS.BOOKINGS_ASSIGN);
  const parsed = assignRiderSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };

  try {
    const result = await db.transaction(async (tx) => {
      const [booking] = await tx
        .select()
        .from(bookings)
        .where(eq(bookings.id, parsed.data.bookingId))
        .for("update");

      if (!booking) throw new BookingError("Booking not found.");
      if (booking.status !== "SEARCHING") {
        throw new BookingError("Only bookings still searching can be assigned.");
      }

      const [riderProfile] = await tx
        .select()
        .from(riderProfiles)
        .where(eq(riderProfiles.userId, parsed.data.riderId))
        .for("update");

      if (!riderProfile || riderProfile.status !== "APPROVED") {
        throw new BookingError("Choose an approved rider.");
      }

      const [activeRide] = await tx
        .select({ id: bookings.id })
        .from(bookings)
        .where(
          and(
            eq(bookings.riderId, parsed.data.riderId),
            sql`${bookings.status} in ('RIDER_ASSIGNED','RIDER_ARRIVING','RIDER_ARRIVED','TRIP_STARTED')`,
          ),
        )
        .limit(1);

      if (activeRide) throw new BookingError("That rider already has an active ride.");

      await tx
        .update(bookings)
        .set({
          riderId: parsed.data.riderId,
          status: "RIDER_ASSIGNED",
          acceptedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(bookings.id, booking.id));

      await tx
        .insert(bookingOffers)
        .values({
          bookingId: booking.id,
          riderId: parsed.data.riderId,
          status: "ACCEPTED",
          respondedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: [bookingOffers.bookingId, bookingOffers.riderId],
          set: { status: "ACCEPTED", respondedAt: new Date() },
        });

      await tx
        .update(bookingOffers)
        .set({ status: "EXPIRED", respondedAt: new Date() })
        .where(and(eq(bookingOffers.bookingId, booking.id), eq(bookingOffers.status, "PENDING")));

      await tx.insert(bookingStatusHistory).values({
        bookingId: booking.id,
        status: "RIDER_ASSIGNED",
        note: `Assigned by ${session.user.fullName} (dispatch)`,
        actorId: session.user.id,
        actorRole: session.user.role,
      });

      await notify(
        {
          userId: booking.customerId,
          title: "Rider assigned",
          body: "Our dispatch team assigned a rider to your ride.",
          type: "RIDE_ACCEPTED",
          href: `/app/rides/${booking.id}`,
        },
        tx,
      );

      await notify(
        {
          userId: parsed.data.riderId,
          title: "Ride assigned by dispatch",
          body: `${booking.pickupLocation} → ${booking.destination}. Open the ride to start.`,
          type: "RIDE_REQUEST",
          href: `/rider/rides/${booking.id}`,
        },
        tx,
      );

      return booking;
    });

    await logAudit({
      actorId: session.user.id,
      actorRole: session.user.role,
      action: "BOOKING_ASSIGNED",
      entityType: "booking",
      entityId: result.id,
      description: `Dispatched ${result.bookingCode} to rider ${parsed.data.riderId}`,
    });

    revalidatePath("/admin/bookings");
    revalidatePath(`/admin/bookings/${result.id}`);
    return { ok: true, success: "Rider assigned and both parties notified." };
  } catch (error) {
    return fail(error);
  }
}

export async function adminCancelBookingAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requirePermission(PERMISSIONS.BOOKINGS_CANCEL);
  const parsed = adminCancelBookingSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };

  try {
    const booking = await db.transaction(async (tx) => {
      const [row] = await tx
        .select()
        .from(bookings)
        .where(eq(bookings.id, parsed.data.bookingId))
        .for("update");

      if (!row) throw new BookingError("Booking not found.");
      if (row.status === "TRIP_COMPLETED" || row.status === "CANCELLED") {
        throw new BookingError("This booking is already closed.");
      }
      if (row.status === "TRIP_STARTED") {
        throw new BookingError("A trip in progress must be resolved by support, not cancelled here.");
      }

      await tx
        .update(bookings)
        .set({
          status: "CANCELLED",
          cancelledAt: new Date(),
          cancelledBy: session.user.id,
          cancellationReason: parsed.data.reason,
          cancellationFee: "0",
          updatedAt: new Date(),
        })
        .where(eq(bookings.id, row.id));

      await tx.insert(bookingStatusHistory).values({
        bookingId: row.id,
        status: "CANCELLED",
        note: `Cancelled by ${session.user.fullName}: ${parsed.data.reason}`,
        actorId: session.user.id,
        actorRole: session.user.role,
      });

      await tx
        .update(bookingOffers)
        .set({ status: "EXPIRED", respondedAt: new Date() })
        .where(and(eq(bookingOffers.bookingId, row.id), eq(bookingOffers.status, "PENDING")));

      await notify(
        {
          userId: row.customerId,
          title: "Booking cancelled",
          body: `Your ride was cancelled by our team. Reason: ${parsed.data.reason}. No charge applies.`,
          type: "RIDE_CANCELLED",
          href: "/app/book",
        },
        tx,
      );

      if (row.riderId) {
        await notify(
          {
            userId: row.riderId,
            title: "Booking cancelled",
            body: `${row.bookingCode} was cancelled by dispatch. You are free for other rides.`,
            type: "RIDE_CANCELLED",
            href: "/rider",
          },
          tx,
        );
      }

      return row;
    });

    await logAudit({
      actorId: session.user.id,
      actorRole: session.user.role,
      action: "BOOKING_CANCELLED_BY_STAFF",
      entityType: "booking",
      entityId: booking.id,
      description: `Staff cancelled ${booking.bookingCode}: ${parsed.data.reason}`,
      metadata: { reason: parsed.data.reason, refund: Boolean(parsed.data.refund) },
    });

    revalidatePath("/admin/bookings");
    revalidatePath(`/admin/bookings/${booking.id}`);
    return { ok: true, success: "Booking cancelled and parties notified." };
  } catch (error) {
    return fail(error);
  }
}

/* -------------------------------------------------------------------------- */
/*                              Withdrawals                                   */
/* -------------------------------------------------------------------------- */

export async function decideWithdrawalAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requirePermission(PERMISSIONS.WITHDRAWALS_APPROVE);
  const parsed = withdrawalDecisionSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };

  const { withdrawalId, decision, reason, reference } = parsed.data;

  try {
    const result = await db.transaction(async (tx) => {
      const [withdrawal] = await tx
        .select()
        .from(withdrawals)
        .where(eq(withdrawals.id, withdrawalId))
        .for("update");

      if (!withdrawal) throw new BookingError("Withdrawal not found.");
      if (withdrawal.status === "PAID") throw new BookingError("This withdrawal is already paid.");
      if (withdrawal.status === "REJECTED") throw new BookingError("This withdrawal was rejected.");

      if (decision === "REJECTED") {
        await tx
          .update(withdrawals)
          .set({
            status: "REJECTED",
            rejectionReason: reason ?? "Rejected by finance",
            processedAt: new Date(),
            processedBy: session.user.id,
          })
          .where(eq(withdrawals.id, withdrawalId));

        await tx
          .update(riderWallets)
          .set({
            availableBalance: sql`${riderWallets.availableBalance} + ${withdrawal.amount}::numeric`,
            pendingWithdrawal: sql`${riderWallets.pendingWithdrawal} - ${withdrawal.amount}::numeric`,
            updatedAt: new Date(),
          })
          .where(eq(riderWallets.riderId, withdrawal.riderId));

        await notify(
          {
            userId: withdrawal.riderId,
            title: "Withdrawal rejected",
            body: `${money(withdrawal.amount)} KES was returned to your balance. Reason: ${reason ?? "not specified"}.`,
            type: "WITHDRAWAL",
            href: "/rider/withdrawals",
          },
          tx,
        );

        return { status: "REJECTED" as const, withdrawal };
      }

      if (decision === "APPROVED") {
        await tx
          .update(withdrawals)
          .set({
            status: "APPROVED",
            processedAt: new Date(),
            processedBy: session.user.id,
            payoutReference: reference ?? null,
          })
          .where(eq(withdrawals.id, withdrawalId));

        await notify(
          {
            userId: withdrawal.riderId,
            title: "Withdrawal approved",
            body: `${money(withdrawal.amount)} KES to ${formatKenyanPhone(withdrawal.destinationPhone)} is queued for payout.`,
            type: "WITHDRAWAL",
            href: "/rider/withdrawals",
          },
          tx,
        );

        return { status: "APPROVED" as const, withdrawal };
      }

      // PAID
      if (withdrawal.status !== "APPROVED") {
        throw new BookingError("Approve the request before marking it paid.");
      }

      await tx
        .update(withdrawals)
        .set({
          status: "PAID",
          processedAt: new Date(),
          processedBy: session.user.id,
          payoutReference: reference ?? withdrawal.payoutReference,
        })
        .where(eq(withdrawals.id, withdrawalId));

      const [wallet] = await tx
        .select()
        .from(riderWallets)
        .where(eq(riderWallets.riderId, withdrawal.riderId))
        .for("update");

      const balanceAfter = (
        Number(wallet?.availableBalance ?? 0)
      ).toFixed(2);

      await tx
        .update(riderWallets)
        .set({
          pendingWithdrawal: sql`${riderWallets.pendingWithdrawal} - ${withdrawal.amount}::numeric`,
          updatedAt: new Date(),
        })
        .where(eq(riderWallets.riderId, withdrawal.riderId));

      await tx.insert(transactions).values({
        userId: withdrawal.riderId,
        type: "WITHDRAWAL",
        direction: "DEBIT",
        amount: withdrawal.amount,
        balanceAfter,
        description: `M-Pesa payout ${withdrawal.reference}`,
        reference: withdrawal.payoutReference ?? withdrawal.reference,
      });

      await notify(
        {
          userId: withdrawal.riderId,
          title: "Withdrawal paid",
          body: `${money(withdrawal.amount)} KES sent to ${formatKenyanPhone(withdrawal.destinationPhone)}. Ref ${withdrawal.payoutReference ?? withdrawal.reference}.`,
          type: "WITHDRAWAL",
          href: "/rider/withdrawals",
        },
        tx,
      );

      return { status: "PAID" as const, withdrawal };
    });

    await logAudit({
      actorId: session.user.id,
      actorRole: session.user.role,
      action: `WITHDRAWAL_${result.status}`,
      entityType: "withdrawal",
      entityId: withdrawalId,
      description: `Withdrawal ${result.withdrawal.reference} marked ${result.status.toLowerCase()} (${money(result.withdrawal.amount)} KES)`,
    });

    revalidatePath("/admin/withdrawals");
    revalidatePath("/admin/finance");
    return { ok: true, success: `Withdrawal ${result.status.toLowerCase()}.` };
  } catch (error) {
    return fail(error);
  }
}

/* -------------------------------------------------------------------------- */
/*                                 Complaints                                 */
/* -------------------------------------------------------------------------- */

export async function updateComplaintAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requirePermission(PERMISSIONS.COMPLAINTS_MANAGE);
  const parsed = complaintUpdateSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };

  try {
    const [complaint] = await db
      .select({ customerId: complaints.customerId, reference: complaints.reference })
      .from(complaints)
      .where(eq(complaints.id, parsed.data.complaintId))
      .limit(1);

    if (!complaint) return { error: "Complaint not found." };

    await db
      .update(complaints)
      .set({
        status: parsed.data.status,
        resolution: parsed.data.resolution ?? null,
        priority: parsed.data.priority ?? undefined,
        assignedTo: session.user.id,
        resolvedAt:
          parsed.data.status === "RESOLVED" || parsed.data.status === "DISMISSED"
            ? new Date()
            : null,
        updatedAt: new Date(),
      })
      .where(eq(complaints.id, parsed.data.complaintId));

    if (parsed.data.status === "RESOLVED" || parsed.data.status === "DISMISSED") {
      await notify({
        userId: complaint.customerId,
        title: `Complaint ${parsed.data.status.toLowerCase()}`,
        body: parsed.data.resolution
          ? `Ref ${complaint.reference}: ${parsed.data.resolution}`
          : `Ref ${complaint.reference} has been ${parsed.data.status.toLowerCase()}.`,
        type: "SYSTEM",
        href: "/app/support",
      });
    }

    await logAudit({
      actorId: session.user.id,
      actorRole: session.user.role,
      action: "COMPLAINT_UPDATED",
      entityType: "complaint",
      entityId: parsed.data.complaintId,
      description: `Complaint ${complaint.reference} → ${parsed.data.status}`,
    });

    revalidatePath("/admin/complaints");
    return { ok: true, success: "Complaint updated." };
  } catch (error) {
    return fail(error);
  }
}

/* -------------------------------------------------------------------------- */
/*                                   Staff                                    */
/* -------------------------------------------------------------------------- */

export async function createStaffAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requirePermission(PERMISSIONS.STAFF_MANAGE);
  const parsed = createStaffSchema.safeParse({
    ...Object.fromEntries(formData),
    permissions: formData.getAll("permissions").map(String),
  });
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };

  const data = parsed.data;

  // Only an owner can mint another owner.
  if (data.role === "SUPER_ADMIN" && session.user.role !== "SUPER_ADMIN") {
    return { error: "Only the owner can add another owner." };
  }

  try {
    const [existing] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.phone, data.phone))
      .limit(1);

    if (existing) return { fieldErrors: { phone: "This phone number already has an account." } };

    const passwordHash = await hashPassword(data.password);

    const created = await db.transaction(async (tx) => {
      const [user] = await tx
        .insert(users)
        .values({
          role: data.role,
          fullName: data.fullName,
          phone: data.phone,
          email: data.email ?? null,
          passwordHash,
          status: "ACTIVE",
        })
        .returning();

      await tx.insert(staffProfiles).values({
        userId: user.id,
        jobTitle: data.jobTitle || null,
        department: data.department || null,
        permissions: data.permissions,
        createdBy: session.user.id,
      });

      await notify(
        {
          userId: user.id,
          title: "Your staff account is ready",
          body: `You were added as ${data.role.replaceAll("_", " ").toLowerCase()}. Change your password after signing in.`,
          type: "ACCOUNT",
          href: "/admin",
        },
        tx,
      );

      return user;
    });

    await logAudit({
      actorId: session.user.id,
      actorRole: session.user.role,
      action: "STAFF_CREATED",
      entityType: "user",
      entityId: created.id,
      description: `Created ${data.role} account for ${data.fullName}`,
      metadata: { permissions: data.permissions },
    });

    revalidatePath("/admin/staff");
    return { ok: true, success: `${data.fullName} can now sign in with ${data.phone}.` };
  } catch (error) {
    return fail(error);
  }
}

export async function updateStaffAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requirePermission(PERMISSIONS.STAFF_MANAGE);
  const parsed = updateStaffSchema.safeParse({
    ...Object.fromEntries(formData),
    permissions: formData.getAll("permissions").map(String),
  });
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };

  if (parsed.data.userId === session.user.id && parsed.data.role !== session.user.role) {
    return { error: "You cannot change your own role." };
  }

  try {
    await db.transaction(async (tx) => {
      await tx
        .update(users)
        .set({ role: parsed.data.role, updatedAt: new Date() })
        .where(eq(users.id, parsed.data.userId));

      await tx
        .update(staffProfiles)
        .set({
          jobTitle: parsed.data.jobTitle || null,
          department: parsed.data.department || null,
          permissions: parsed.data.permissions,
          updatedAt: new Date(),
        })
        .where(eq(staffProfiles.userId, parsed.data.userId));
    });

    await logAudit({
      actorId: session.user.id,
      actorRole: session.user.role,
      action: "STAFF_UPDATED",
      entityType: "user",
      entityId: parsed.data.userId,
      description: `Staff role/permissions updated to ${parsed.data.role}`,
      metadata: { permissions: parsed.data.permissions },
    });

    revalidatePath("/admin/staff");
    return { ok: true, success: "Staff permissions updated." };
  } catch (error) {
    return fail(error);
  }
}

export async function deactivateStaffAction(userId: string): Promise<ActionState> {
  const session = await requirePermission(PERMISSIONS.STAFF_MANAGE);
  if (userId === session.user.id) return { error: "You cannot deactivate your own account." };

  try {
    const [target] = await db
      .select({ id: users.id, fullName: users.fullName, status: users.status })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (!target) return { error: "Staff member not found." };

    const nextStatus = target.status === "ACTIVE" ? "DEACTIVATED" : "ACTIVE";

    await db.update(users).set({ status: nextStatus, updatedAt: new Date() }).where(eq(users.id, userId));

    await logAudit({
      actorId: session.user.id,
      actorRole: session.user.role,
      action: nextStatus === "ACTIVE" ? "STAFF_REACTIVATED" : "STAFF_DEACTIVATED",
      entityType: "user",
      entityId: userId,
      description: `${target.fullName} ${nextStatus === "ACTIVE" ? "reactivated" : "deactivated"}`,
    });

    revalidatePath("/admin/staff");
    return {
      ok: true,
      success: nextStatus === "ACTIVE" ? "Staff account reactivated." : "Staff account deactivated.",
    };
  } catch (error) {
    return fail(error);
  }
}

/* -------------------------------------------------------------------------- */
/*                                  Settings                                  */
/* -------------------------------------------------------------------------- */

export async function updateSettingsAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requirePermission(PERMISSIONS.SETTINGS_MANAGE);
  const parsed = platformSettingsSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };

  const data = parsed.data;

  if (data.minimumFare < data.baseFare) {
    return { fieldErrors: { minimumFare: "Minimum fare cannot be below the base fare." } };
  }
  if (data.commissionType === "PERCENTAGE" && data.commissionValue > 50) {
    return { fieldErrors: { commissionValue: "Percentage commission above 50% is not allowed." } };
  }

  const serviceAreas = (data.serviceAreas ?? "")
    .split(",")
    .map((area) => area.trim())
    .filter(Boolean);

  try {
    await db
      .update(platformSettings)
      .set({
        platformName: data.platformName,
        logoUrl: data.logoUrl || null,
        supportPhone: data.supportPhone,
        supportEmail: data.supportEmail ?? null,
        supportWhatsapp: data.supportWhatsapp || null,
        contactAddress: data.contactAddress ?? null,
        baseFare: money(data.baseFare),
        perKmFare: money(data.perKmFare),
        minimumFare: money(data.minimumFare),
        commissionType: data.commissionType,
        commissionValue: money(data.commissionValue),
        maxOutstandingCommission: money(data.maxOutstandingCommission ?? 200),
        cancellationFee: money(data.cancellationFee),
        cancellationWindowMinutes: data.cancellationWindowMinutes,
        paymentMethods: {
          mpesa: Boolean(data.mpesaEnabled),
          cash: Boolean(data.cashEnabled),
        },
        operatingHours: {
          open: data.openTime,
          close: data.closeTime,
          alwaysOpen: Boolean(data.alwaysOpen),
        },
        serviceAreas,
        notifications: {
          customerSms: Boolean(data.notifyCustomerSms),
          riderSms: Boolean(data.notifyRiderSms),
          emailAlerts: Boolean(data.notifyEmail),
          push: Boolean(data.notifyPush),
        },
        updatedAt: new Date(),
        updatedBy: session.user.id,
      })
      .where(eq(platformSettings.id, SETTINGS_ID));

    invalidateSettings();

    await logAudit({
      actorId: session.user.id,
      actorRole: session.user.role,
      action: "SETTINGS_UPDATED",
      entityType: "platform_settings",
      entityId: SETTINGS_ID,
      description: "Platform settings updated",
      metadata: {
        commissionType: data.commissionType,
        commissionValue: data.commissionValue,
        baseFare: data.baseFare,
      },
    });

    revalidatePath("/admin/settings");
    revalidatePath("/app/book");
    revalidatePath("/");
    return { ok: true, success: "Settings saved. New fares apply to the next booking." };
  } catch (error) {
    return fail(error);
  }
}


/**
 * Records cash commission the rider has paid back to the platform.
 * Only finance/owner can clear a rider's debt; every change is audited.
 */
export async function settleCommissionAction(riderId: string, amount?: number): Promise<ActionState> {
  const session = await requirePermission(PERMISSIONS.FINANCE_MANAGE);

  try {
    const result = await db.transaction(async (tx) => {
      const [wallet] = await tx
        .select({ outstanding: riderWallets.outstandingCommission })
        .from(riderWallets)
        .where(eq(riderWallets.riderId, riderId))
        .for("update")
        .limit(1);

      const outstanding = Number(wallet?.outstanding ?? 0);
      if (outstanding <= 0) throw new BookingError("This rider has no outstanding commission.");

      const requested = amount && amount > 0 ? amount : outstanding;
      const settled = money(Math.min(requested, outstanding));

      await tx
        .update(riderWallets)
        .set({
          outstandingCommission: sql`${riderWallets.outstandingCommission} - ${settled}::numeric`,
          updatedAt: new Date(),
        })
        .where(eq(riderWallets.riderId, riderId));

      await tx.insert(transactions).values({
        userId: riderId,
        type: "ADJUSTMENT",
        direction: "CREDIT",
        amount: settled,
        description: "Commission settled with platform",
        reference: `COMM-${Date.now()}`,
      });

      await notify(
        {
          userId: riderId,
          title: `Commission cleared · ${settled} KES`,
          body: `Your unpaid commission is now ${money(Math.max(outstanding - Number(settled), 0))} KES.`,
          type: "PAYMENT",
          href: "/rider/earnings",
        },
        tx,
      );

      return { settled, remaining: money(Math.max(outstanding - Number(settled), 0)) };
    });

    await logAudit({
      actorId: session.user.id,
      actorRole: session.user.role,
      action: "COMMISSION_SETTLED",
      entityType: "rider_wallet",
      entityId: riderId,
      description: `Settled ${result.settled} KES of commission`,
      metadata: { riderId, settled: result.settled },
    });

    revalidatePath("/admin/finance");
    revalidatePath("/admin/riders");
    return { ok: true, success: `Settled ${result.settled} KES. Remaining ${result.remaining} KES.` };
  } catch (error) {
    return fail(error);
  }
}

export async function markTransactionsReviewedAction(): Promise<ActionState> {
  const session = await requirePermission(PERMISSIONS.FINANCE_MANAGE);
  await notifyStaff(
    {
      title: "Finance review logged",
      body: `${session.user.fullName} reviewed the ledger.`,
      type: "SYSTEM",
      href: "/admin/finance",
    },
    ["SUPER_ADMIN", "FINANCE"],
  );
  await logAudit({
    actorId: session.user.id,
    actorRole: session.user.role,
    action: "FINANCE_REVIEWED",
    entityType: "finance",
    entityId: "ledger",
    description: "Finance ledger reviewed",
  });
  return { ok: true, success: "Review recorded in the audit trail." };
}

export async function noopAction(): Promise<ActionState> {
  return { ok: true };
}

/* Form-action wrappers: server components cannot pass inline closures to a
   client component, so each row posts its id as a hidden field instead. */

export async function deactivateStaffFormAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const userId = String(formData.get("userId") ?? "");
  if (!userId) return { error: "Member not found." };
  return deactivateStaffAction(userId);
}

export async function reactivateAccountFormAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const userId = String(formData.get("userId") ?? "");
  if (!userId) return { error: "Account not found." };
  return reactivateAccountAction(userId);
}
