import { desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";

import { db } from "@/lib/db";
import { bookings, payments } from "@/lib/db/schema";
import { getSession } from "@/lib/auth/session";
import { isAdminRole } from "@/lib/permissions";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Lightweight ride status feed used by the ride screens (no map, just state). */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });

  const { id } = await params;

  const [booking] = await db
    .select({
      id: bookings.id,
      code: bookings.bookingCode,
      status: bookings.status,
      customerId: bookings.customerId,
      riderId: bookings.riderId,
      updatedAt: bookings.updatedAt,
      acceptedAt: bookings.acceptedAt,
      arrivedAt: bookings.arrivedAt,
      startedAt: bookings.startedAt,
      completedAt: bookings.completedAt,
      cancelledAt: bookings.cancelledAt,
      finalFare: bookings.finalFare,
      estimatedFare: bookings.estimatedFare,
    })
    .from(bookings)
    .where(eq(bookings.id, id))
    .limit(1);

  if (!booking) return NextResponse.json({ error: "not found" }, { status: 404 });

  const isParty =
    booking.customerId === session.user.id || booking.riderId === session.user.id;
  if (!isParty && !isAdminRole(session.user.role)) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const [payment] = await db
    .select({
      id: payments.id,
      status: payments.status,
      method: payments.method,
      amount: payments.amount,
      receipt: payments.mpesaReceipt,
    })
    .from(payments)
    .where(eq(payments.bookingId, id))
    .orderBy(desc(payments.createdAt))
    .limit(1);

  return NextResponse.json(
    { ...booking, payment: payment ?? null, serverTime: new Date().toISOString() },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  // Explicitly unsupported: state changes go through validated server actions.
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });
  const { id } = await params;
  return NextResponse.json(
    { error: "Use the ride actions to change status", bookingId: id },
    { status: 405 },
  );
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: { Allow: "GET, OPTIONS" } });
}
