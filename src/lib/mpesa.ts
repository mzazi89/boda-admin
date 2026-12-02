import "server-only";

import { normalizeKenyanPhone } from "@/lib/money";

/**
 * Safaricom Daraja (M-Pesa) integration.
 *
 * All credentials come from the environment - nothing is hardcoded. When the
 * credentials are absent the platform runs in "simulation" mode so the booking
 * and payment workflows remain fully testable in development; the UI marks those
 * payments as simulated and the admin finance view separates them from live
 * M-Pesa transactions.
 */

export interface DarajaConfig {
  consumerKey: string;
  consumerSecret: string;
  shortcode: string;
  passkey: string;
  callbackUrl: string;
  environment: "sandbox" | "production";
  transactionType: "CustomerPayBillOnline" | "CustomerBuyGoodsOnline";
  allowedIps: string[];
  callbackSecret?: string;
}

export function darajaConfig(): DarajaConfig | null {
  const consumerKey = process.env.DARAJA_CONSUMER_KEY;
  const consumerSecret = process.env.DARAJA_CONSUMER_SECRET;
  const shortcode = process.env.DARAJA_SHORTCODE;
  const passkey = process.env.DARAJA_PASSKEY;
  const callbackUrl = process.env.DARAJA_CALLBACK_URL;

  if (!consumerKey || !consumerSecret || !shortcode || !passkey || !callbackUrl) {
    return null;
  }

  return {
    consumerKey,
    consumerSecret,
    shortcode,
    passkey,
    callbackUrl,
    environment: process.env.DARAJA_ENV === "production" ? "production" : "sandbox",
    transactionType:
      process.env.DARAJA_TRANSACTION_TYPE === "CustomerBuyGoodsOnline"
        ? "CustomerBuyGoodsOnline"
        : "CustomerPayBillOnline",
    allowedIps: (process.env.DARAJA_ALLOWED_IPS ?? "")
      .split(",")
      .map((ip) => ip.trim())
      .filter(Boolean),
    callbackSecret: process.env.DARAJA_CALLBACK_SECRET,
  };
}

export function isDarajaConfigured(): boolean {
  return darajaConfig() !== null;
}

function baseUrl(config: DarajaConfig): string {
  return config.environment === "production"
    ? "https://api.safaricom.co.ke"
    : "https://sandbox.safaricom.co.ke";
}

let tokenCache: { token: string; expiresAt: number } | null = null;

async function accessToken(config: DarajaConfig): Promise<string> {
  if (tokenCache && tokenCache.expiresAt > Date.now() + 30_000) {
    return tokenCache.token;
  }

  const auth = Buffer.from(`${config.consumerKey}:${config.consumerSecret}`).toString("base64");
  const response = await fetch(
    `${baseUrl(config)}/oauth/v1/generate?grant_type=client_credentials`,
    {
      headers: { Authorization: `Basic ${auth}` },
      cache: "no-store",
    },
  );

  if (!response.ok) {
    throw new Error(`Daraja OAuth failed (${response.status})`);
  }

  const data = (await response.json()) as { access_token?: string; expires_in?: string };
  if (!data.access_token) throw new Error("Daraja OAuth returned no access token");

  tokenCache = {
    token: data.access_token,
    expiresAt: Date.now() + Number(data.expires_in ?? 3599) * 1000,
  };
  return tokenCache.token;
}

export function darajaTimestamp(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Nairobi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).formatToParts(date);
  const pick = (type: string) => parts.find((p) => p.type === type)?.value ?? "00";
  return `${pick("year")}${pick("month")}${pick("day")}${pick("hour")}${pick("minute")}${pick("second")}`;
}

export interface StkPushResult {
  merchantRequestId: string;
  checkoutRequestId: string;
  responseCode: string;
  responseDescription: string;
  customerMessage: string;
  simulated: boolean;
}

export interface StkPushInput {
  phone: string;
  amount: number | string;
  accountReference: string;
  description: string;
}

/**
 * Triggers an STK push (Lipa na M-Pesa online prompt on the customer handset).
 * Throws on transport/credential errors so callers can mark the payment FAILED.
 */
export async function stkPush(
  input: StkPushInput,
  config: DarajaConfig | null = darajaConfig(),
): Promise<StkPushResult> {
  const phone = normalizeKenyanPhone(input.phone);
  if (!phone) throw new Error("Invalid M-Pesa phone number");

  if (!config) {
    // Simulation mode - deterministic ids so the flow can be exercised end-to-end.
    const suffix = Math.random().toString(36).slice(2, 10).toUpperCase();
    return {
      merchantRequestId: `SIM-MERCHANT-${suffix}`,
      checkoutRequestId: `SIM-CHECKOUT-${suffix}`,
      responseCode: "0",
      responseDescription: "Success. Request accepted for processing (simulation mode)",
      customerMessage:
        "Simulation mode: no real STK prompt was sent. Use 'Simulate payment' to complete this ride.",
      simulated: true,
    };
  }

  const timestamp = darajaTimestamp();
  const password = Buffer.from(`${config.shortcode}${config.passkey}${timestamp}`).toString("base64");
  const amount = Math.max(1, Math.round(Number(input.amount)));

  const response = await fetch(`${baseUrl(config)}/mpesa/stkpush/v1/processrequest`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${await accessToken(config)}`,
      "Content-Type": "application/json",
    },
    cache: "no-store",
    body: JSON.stringify({
      BusinessShortCode: config.shortcode,
      Password: password,
      Timestamp: timestamp,
      TransactionType: config.transactionType,
      Amount: amount,
      PartyA: phone,
      PartyB: config.shortcode,
      PhoneNumber: phone,
      CallBackURL: config.callbackUrl,
      AccountReference: input.accountReference.slice(0, 12),
      TransactionDesc: input.description.slice(0, 60),
    }),
  });

  const data = (await response.json()) as Record<string, string>;
  if (!response.ok || data.ResponseCode !== "0") {
    throw new Error(
      data.errorMessage ?? data.ResponseDescription ?? `STK push failed (${response.status})`,
    );
  }

  return {
    merchantRequestId: data.MerchantRequestID ?? "",
    checkoutRequestId: data.CheckoutRequestID ?? "",
    responseCode: data.ResponseCode ?? "0",
    responseDescription: data.ResponseDescription ?? "Accepted",
    customerMessage: data.CustomerMessage ?? "Enter your M-Pesa PIN to complete payment.",
    simulated: false,
  };
}

export interface ParsedCallback {
  merchantRequestId: string;
  checkoutRequestId: string;
  resultCode: number;
  resultDesc: string;
  receipt?: string;
  amount?: number;
  phone?: string;
  transactionDate?: string;
}

export function parseStkCallback(payload: unknown): ParsedCallback | null {
  const body = payload as {
    Body?: {
      stkCallback?: {
        MerchantRequestID?: string;
        CheckoutRequestID?: string;
        ResultCode?: number;
        ResultDesc?: string;
        CallbackMetadata?: { Item?: Array<{ Name: string; Value?: string | number }> };
      };
    };
  };
  const callback = body?.Body?.stkCallback;
  if (!callback?.CheckoutRequestID) return null;

  const items = callback.CallbackMetadata?.Item ?? [];
  const value = (name: string) => items.find((item) => item.Name === name)?.Value;

  return {
    merchantRequestId: callback.MerchantRequestID ?? "",
    checkoutRequestId: callback.CheckoutRequestID,
    resultCode: Number(callback.ResultCode ?? -1),
    resultDesc: callback.ResultDesc ?? "",
    receipt: value("MpesaReceiptNumber")?.toString(),
    amount: value("Amount") ? Number(value("Amount")) : undefined,
    phone: value("PhoneNumber")?.toString(),
    transactionDate: value("TransactionDate")?.toString(),
  };
}

/**
 * Callback authenticity check.
 *
 * Daraja cannot sign callbacks, so we (1) require the shared secret header when
 * DARAJA_CALLBACK_SECRET is configured, (2) optionally restrict source IPs to the
 * Safaricom ranges, and (3) always verify the CheckoutRequestID against a payment
 * we created, plus reject replays of already-settled payments.
 */
export function verifyCallbackSource(headers: Headers): { ok: boolean; reason?: string } {
  const config = darajaConfig();
  if (!config) return { ok: true };

  if (config.callbackSecret) {
    const provided =
      headers.get("x-callback-secret") ?? headers.get("x-boda-callback-secret") ?? "";
    if (provided !== config.callbackSecret) {
      return { ok: false, reason: "Invalid callback secret" };
    }
  }

  if (config.allowedIps.length > 0) {
    const forwarded = headers.get("x-forwarded-for");
    const ip = (forwarded ? forwarded.split(",")[0] : headers.get("x-real-ip"))?.trim();
    if (!ip || !config.allowedIps.includes(ip)) {
      return { ok: false, reason: "Callback source IP not allowed" };
    }
  }

  return { ok: true };
}

export const MPESA_RESULT_CODES: Record<number, string> = {
  0: "Payment completed successfully",
  1: "Insufficient M-Pesa balance",
  1019: "Transaction expired before the customer entered their PIN",
  1032: "Payment cancelled by the customer",
  1037: "Customer is unreachable (phone off or no network)",
  2001: "Wrong M-Pesa PIN entered",
  1001: "Unable to lock subscriber for processing",
};
