import { NextResponse } from "next/server";

import {
  failCommissionPayment,
  failMpesaPayment,
  settleCommissionPayment,
  settleMpesaPayment,
} from "@/lib/payments";
import { MPESA_RESULT_CODES, parseStkCallback, verifyCallbackSource } from "@/lib/mpesa";
import { logAudit } from "@/lib/audit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Daraja STK callback endpoint.
 *
 * Daraja sends no signature, so authenticity is enforced with a shared secret
 * header and/or an IP allowlist (DARAJA_CALLBACK_SECRET / DARAJA_ALLOWED_IPS),
 * then the CheckoutRequestID is matched to a payment we created. Settlement is
 * idempotent, so Daraja retries cannot double-credit a wallet.
 */
export async function POST(request: Request) {
  const source = verifyCallbackSource(request.headers);
  if (!source.ok) {
    await logAudit({
      action: "MPESA_CALLBACK_REJECTED",
      entityType: "payment",
      entityId: null,
      description: `Rejected M-Pesa callback: ${source.reason}`,
      metadata: { reason: source.reason },
    });
    return NextResponse.json({ ResultCode: 1, ResultDesc: "Rejected" }, { status: 401 });
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ ResultCode: 1, ResultDesc: "Invalid JSON" }, { status: 400 });
  }

  const parsed = parseStkCallback(payload);
  if (!parsed) {
    return NextResponse.json({ ResultCode: 1, ResultDesc: "Malformed callback" }, { status: 400 });
  }

  try {
    if (parsed.resultCode === 0) {
      const result = await settleMpesaPayment({
        checkoutRequestId: parsed.checkoutRequestId,
        receipt: parsed.receipt,
        amount: parsed.amount,
        phone: parsed.phone,
        resultDesc: parsed.resultDesc,
        raw: payload,
      });

      // A checkout id can belong to a ride fare or to a rider's commission.
      if (!result.ok) {
        const commission = await settleCommissionPayment({
          checkoutRequestId: parsed.checkoutRequestId,
          receipt: parsed.receipt,
          amount: parsed.amount,
          phone: parsed.phone,
          resultDesc: parsed.resultDesc,
          raw: payload,
        });
        if (!commission.ok) {
          return NextResponse.json({ ResultCode: 1, ResultDesc: commission.message }, { status: 404 });
        }
      }
    } else {
      const description =
        parsed.resultDesc || MPESA_RESULT_CODES[parsed.resultCode] || "Payment failed";

      await failMpesaPayment({
        checkoutRequestId: parsed.checkoutRequestId,
        resultCode: parsed.resultCode,
        resultDesc: description,
        raw: payload,
      });
      // Harmless when the reference is a ride payment: no commission row matches.
      await failCommissionPayment({
        checkoutRequestId: parsed.checkoutRequestId,
        resultCode: parsed.resultCode,
        resultDesc: description,
        raw: payload,
      });
    }

    // Daraja expects this exact acknowledgement shape.
    return NextResponse.json({ ResultCode: 0, ResultDesc: "Accepted" });
  } catch (error) {
    console.error("[mpesa callback]", error);
    return NextResponse.json({ ResultCode: 1, ResultDesc: "Processing error" }, { status: 500 });
  }
}

export async function GET() {
  return NextResponse.json({ ok: true, message: "Daraja callback endpoint" });
}
