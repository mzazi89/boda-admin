import "server-only";

import { eq } from "drizzle-orm";

import { db } from "@/lib/db";
import { commissionPayments, riderWallets } from "@/lib/db/schema";
import { stkPush, darajaConfig } from "@/lib/mpesa";
import { settleCommissionPayment } from "@/lib/payments";
import { money, toCents } from "@/lib/money";

export interface CommissionPaymentState {
  error?: string;
  success?: string;
}

/**
 * Sends an STK push for the rider's outstanding commission.
 *
 * When Daraja credentials are absent the push runs in simulation mode and the
 * balance is cleared immediately so the flow stays testable end to end.
 */
export async function payRiderCommission(input: {
  riderId: string;
  phone: string;
}): Promise<CommissionPaymentState> {
  const [wallet] = await db
    .select({ outstanding: riderWallets.outstandingCommission })
    .from(riderWallets)
    .where(eq(riderWallets.riderId, input.riderId))
    .limit(1);

  const outstanding = money(wallet?.outstanding ?? 0);
  if (toCents(outstanding) <= 0) {
    return { error: "You have no unpaid commission." };
  }

  const amount = Math.max(1, Math.ceil(Number(outstanding)));

  try {
    const push = await stkPush({
      phone: input.phone,
      amount,
      accountReference: "BODAGO-COMM",
      description: "BodaGo commission",
    });

    await db.insert(commissionPayments).values({
      riderId: input.riderId,
      amount: money(amount),
      phone: input.phone,
      status: "PENDING",
      merchantRequestId: push.merchantRequestId,
      checkoutRequestId: push.checkoutRequestId,
      resultDesc: push.customerMessage,
    });

    if (push.simulated) {
      await settleCommissionPayment({
        checkoutRequestId: push.checkoutRequestId,
        receipt: `SIM${Date.now().toString().slice(-8)}`,
        amount,
        phone: input.phone,
        resultDesc: "Simulated commission payment",
      });
      return {
        success: `Simulated payment: ${money(amount)} KES commission cleared. Add Daraja credentials for a real STK prompt.`,
      };
    }

    return {
      success: `M-Pesa prompt sent to ${input.phone}. Enter your PIN to pay ${money(amount)} KES commission.`,
    };
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : "Could not start the M-Pesa payment.",
    };
  }
}
