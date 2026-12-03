import "server-only";

import { and, eq, sql } from "drizzle-orm";

import { db } from "@/lib/db";
import { bookings, commissionPayments, payments, riderWallets, transactions, users } from "@/lib/db/schema";
import { notify, notifyStaff } from "@/lib/notifications";
import { logAudit } from "@/lib/audit";
import { money, toCents } from "@/lib/money";

export interface SettleInput {
  checkoutRequestId?: string;
  paymentId?: string;
  receipt?: string | null;
  amount?: number | string | null;
  phone?: string | null;
  raw?: unknown;
  resultDesc?: string;
}

export interface SettleResult {
  ok: boolean;
  alreadySettled?: boolean;
  paymentId?: string;
  bookingId?: string;
  message: string;
}

/**
 * Marks an M-Pesa payment as PAID and posts the ledger entries exactly once.
 *
 * Idempotent: Daraja retries callbacks, and customers can tap "pay" twice. The
 * payment row is locked, replays short-circuit, and the rider earning credit is
 * guarded by an existing-transaction check inside the same transaction.
 */
export async function settleMpesaPayment(input: SettleInput): Promise<SettleResult> {
  return db.transaction(async (tx) => {
    const filters = input.paymentId
      ? eq(payments.id, input.paymentId)
      : input.checkoutRequestId
        ? eq(payments.checkoutRequestId, input.checkoutRequestId)
        : null;

    if (!filters) return { ok: false, message: "No payment reference supplied" };

    const [payment] = await tx.select().from(payments).where(filters).for("update");
    if (!payment) return { ok: false, message: "Payment not found for this reference" };

    if (payment.status === "PAID") {
      return {
        ok: true,
        alreadySettled: true,
        paymentId: payment.id,
        bookingId: payment.bookingId,
        message: "Payment already settled",
      };
    }

    const [booking] = await tx
      .select()
      .from(bookings)
      .where(eq(bookings.id, payment.bookingId))
      .for("update");

    if (!booking) return { ok: false, message: "Booking missing for this payment" };

    const settledAmount = money(input.amount ?? payment.amount);

    await tx
      .update(payments)
      .set({
        status: "PAID",
        amount: settledAmount,
        mpesaReceipt: input.receipt ?? payment.mpesaReceipt,
        phone: input.phone ?? payment.phone,
        resultCode: 0,
        resultDesc: input.resultDesc ?? "Payment completed",
        paidAt: new Date(),
        rawCallback: (input.raw as Record<string, unknown>) ?? payment.rawCallback,
        updatedAt: new Date(),
      })
      .where(eq(payments.id, payment.id));

    // Customer ledger
    await tx.insert(transactions).values({
      userId: booking.customerId,
      bookingId: booking.id,
      paymentId: payment.id,
      type: "RIDE_PAYMENT",
      direction: "DEBIT",
      amount: settledAmount,
      description: `M-Pesa fare for ${booking.bookingCode}`,
      reference: input.receipt ?? booking.bookingCode,
    });

    // Rider ledger - only once per booking.
    if (booking.riderId && booking.riderEarnings) {
      const [existingEarning] = await tx
        .select({ id: transactions.id })
        .from(transactions)
        .where(
          and(
            eq(transactions.bookingId, booking.id),
            eq(transactions.type, "RIDER_EARNING"),
            eq(transactions.userId, booking.riderId),
          ),
        )
        .limit(1);

      if (!existingEarning) {
        await tx
          .insert(riderWallets)
          .values({ riderId: booking.riderId })
          .onConflictDoNothing();

        const [wallet] = await tx
          .select()
          .from(riderWallets)
          .where(eq(riderWallets.riderId, booking.riderId))
          .for("update");

        const balanceAfter = (
          Number(wallet?.availableBalance ?? 0) + Number(booking.riderEarnings)
        ).toFixed(2);

        await tx.insert(transactions).values({
          userId: booking.riderId,
          bookingId: booking.id,
          paymentId: payment.id,
          type: "RIDER_EARNING",
          direction: "CREDIT",
          amount: booking.riderEarnings,
          balanceAfter,
          description: `Earning for ${booking.bookingCode}`,
          reference: booking.bookingCode,
        });

        await tx
          .update(riderWallets)
          .set({
            availableBalance: sql`${riderWallets.availableBalance} + ${booking.riderEarnings}::numeric`,
            lifetimeEarnings: sql`${riderWallets.lifetimeEarnings} + ${booking.riderEarnings}::numeric`,
            updatedAt: new Date(),
          })
          .where(eq(riderWallets.riderId, booking.riderId));
      }
    }

    await notify(
      {
        userId: booking.customerId,
        title: "Payment received",
        body: `M-Pesa confirmed ${settledAmount} KES for ${booking.bookingCode}. Receipt: ${input.receipt ?? "—"}.`,
        type: "PAYMENT",
        href: `/app/payments`,
      },
      tx,
    );

    if (booking.riderId) {
      await notify(
        {
          userId: booking.riderId,
          title: "Fare settled",
          body: `${booking.bookingCode} paid by M-Pesa. Your ${booking.riderEarnings ?? "0"} KES earning is in your wallet.`,
          type: "PAYMENT",
          href: "/rider/earnings",
        },
        tx,
      );
    }

    await logAudit(
      {
        action: "PAYMENT_SETTLED",
        entityType: "payment",
        entityId: payment.id,
        description: `M-Pesa payment of ${settledAmount} KES settled for ${booking.bookingCode}`,
        metadata: { receipt: input.receipt, bookingId: booking.id },
      },
      tx,
    );

    return {
      ok: true,
      paymentId: payment.id,
      bookingId: booking.id,
      message: "Payment settled",
    };
  });
}

export async function failMpesaPayment(input: {
  checkoutRequestId: string;
  resultCode: number;
  resultDesc: string;
  raw?: unknown;
}): Promise<void> {
  await db.transaction(async (tx) => {
    const [payment] = await tx
      .select()
      .from(payments)
      .where(eq(payments.checkoutRequestId, input.checkoutRequestId))
      .for("update");

    if (!payment || payment.status === "PAID") return;

    await tx
      .update(payments)
      .set({
        status: "FAILED",
        resultCode: input.resultCode,
        resultDesc: input.resultDesc,
        rawCallback: (input.raw as Record<string, unknown>) ?? null,
        updatedAt: new Date(),
      })
      .where(eq(payments.id, payment.id));

    const [booking] = await tx
      .select({
        id: bookings.id,
        code: bookings.bookingCode,
        customerId: bookings.customerId,
      })
      .from(bookings)
      .where(eq(bookings.id, payment.bookingId))
      .limit(1);

    if (booking) {
      await notify(
        {
          userId: booking.customerId,
          title: "M-Pesa payment failed",
          body: `${input.resultDesc}. You can retry payment or pay the rider in cash.`,
          type: "PAYMENT",
          href: `/app/rides/${booking.id}`,
        },
        tx,
      );
    }

    await logAudit({
      action: "PAYMENT_FAILED",
      entityType: "payment",
      entityId: payment.id,
      description: `M-Pesa payment failed (${input.resultCode}: ${input.resultDesc})`,
      metadata: { checkoutRequestId: input.checkoutRequestId },
    });
  });
}

/** Records a manual refund decision by finance staff. */
export async function recordRefund(input: {
  paymentId: string;
  amount: string;
  actorId: string;
  reason: string;
}): Promise<void> {
  await db.transaction(async (tx) => {
    const [payment] = await tx
      .select()
      .from(payments)
      .where(eq(payments.id, input.paymentId))
      .for("update");

    if (!payment) throw new Error("Payment not found");
    if (payment.status !== "PAID") throw new Error("Only settled payments can be refunded");

    await tx
      .update(payments)
      .set({ status: "REFUNDED", refundedAt: new Date(), updatedAt: new Date() })
      .where(eq(payments.id, payment.id));

    const [booking] = await tx
      .select({ customerId: bookings.customerId, code: bookings.bookingCode })
      .from(bookings)
      .where(eq(bookings.id, payment.bookingId))
      .limit(1);

    if (booking) {
      await tx.insert(transactions).values({
        userId: booking.customerId,
        bookingId: payment.bookingId,
        paymentId: payment.id,
        type: "REFUND",
        direction: "CREDIT",
        amount: input.amount,
        description: `Refund for ${booking.code}: ${input.reason}`,
        reference: booking.code,
      });
    }

    await logAudit(
      {
        actorId: input.actorId,
        action: "PAYMENT_REFUNDED",
        entityType: "payment",
        entityId: payment.id,
        description: `Refund of ${input.amount} KES recorded (${input.reason})`,
        metadata: { reason: input.reason },
      },
      tx,
    );
  });
}

export async function customerDisplayName(userId: string): Promise<string> {
  const [row] = await db
    .select({ name: users.fullName })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  return row?.name ?? "Customer";
}

export async function pendingPaymentNotice(bookingId: string) {
  const [payment] = await db
    .select()
    .from(payments)
    .where(and(eq(payments.bookingId, bookingId), eq(payments.status, "PENDING")))
    .limit(1);
  return payment ?? null;
}

export { notifyStaff };

/* -------------------------------------------------------------------------- */
/*                        Rider commission paid via M-Pesa                     */
/* -------------------------------------------------------------------------- */

export interface CommissionSettleResult {
  ok: boolean;
  alreadySettled?: boolean;
  riderId?: string;
  message: string;
}

/**
 * Clears unpaid commission after an STK push succeeds. Idempotent: Daraja retries
 * the callback, so a PAID row short-circuits and the wallet debit only happens once.
 */
export async function settleCommissionPayment(input: {
  checkoutRequestId: string;
  receipt?: string | null;
  amount?: number | string | null;
  phone?: string | null;
  raw?: unknown;
  resultDesc?: string;
}): Promise<CommissionSettleResult> {
  return db.transaction(async (tx) => {
    const [row] = await tx
      .select()
      .from(commissionPayments)
      .where(eq(commissionPayments.checkoutRequestId, input.checkoutRequestId))
      .for("update");

    if (!row) return { ok: false, message: "No commission payment for this reference" };
    if (row.status === "PAID") {
      return { ok: true, alreadySettled: true, riderId: row.riderId, message: "Commission already settled" };
    }

    const paid = money(input.amount ?? row.amount);

    await tx
      .update(commissionPayments)
      .set({
        status: "PAID",
        amount: paid,
        mpesaReceipt: input.receipt ?? row.mpesaReceipt,
        phone: input.phone ?? row.phone,
        resultCode: 0,
        resultDesc: input.resultDesc ?? "Commission paid",
        paidAt: new Date(),
        rawCallback: (input.raw as Record<string, unknown>) ?? row.rawCallback,
        updatedAt: new Date(),
      })
      .where(eq(commissionPayments.id, row.id));

    const [wallet] = await tx
      .select()
      .from(riderWallets)
      .where(eq(riderWallets.riderId, row.riderId))
      .for("update");

    const outstanding = money(wallet?.outstandingCommission ?? 0);
    // STK charges whole shillings, so any shilling over the debt stays in the wallet.
    const overpayCents = Math.max(toCents(paid) - toCents(outstanding), 0);

    await tx
      .update(riderWallets)
      .set({
        outstandingCommission: sql`greatest(${riderWallets.outstandingCommission} - ${paid}::numeric, 0)`,
        availableBalance: sql`${riderWallets.availableBalance} + ${(overpayCents / 100).toFixed(2)}::numeric`,
        updatedAt: new Date(),
      })
      .where(eq(riderWallets.riderId, row.riderId));

    await tx.insert(transactions).values({
      userId: row.riderId,
      type: "ADJUSTMENT",
      direction: "CREDIT",
      amount: paid,
      description: `Commission paid by M-Pesa${input.receipt ? ` (${input.receipt})` : ""}`,
      reference: input.receipt ?? row.checkoutRequestId ?? undefined,
    });

    await notify(
      {
        userId: row.riderId,
        title: "Commission paid",
        body: `${paid} KES received. Balance owed is now ${Math.max(Number(outstanding) - Number(paid), 0).toFixed(2)} KES.`,
        type: "PAYMENT",
        href: "/rider/earnings",
      },
      tx,
    );

    await logAudit({
      actorId: row.riderId,
      actorRole: "RIDER",
      action: "COMMISSION_PAID_MPESA",
      entityType: "rider_wallet",
      entityId: row.riderId,
      description: `Rider paid ${paid} KES commission by M-Pesa`,
      metadata: { amount: paid, receipt: input.receipt ?? null },
    });

    return { ok: true, riderId: row.riderId, message: "Commission settled" };
  });
}

export async function failCommissionPayment(input: {
  checkoutRequestId: string;
  resultCode: number;
  resultDesc?: string;
  raw?: unknown;
}) {
  await db
    .update(commissionPayments)
    .set({
      status: "FAILED",
      resultCode: input.resultCode,
      resultDesc: input.resultDesc ?? "Failed",
      rawCallback: (input.raw as Record<string, unknown>) ?? null,
      updatedAt: new Date(),
    })
    .where(eq(commissionPayments.checkoutRequestId, input.checkoutRequestId));
}
