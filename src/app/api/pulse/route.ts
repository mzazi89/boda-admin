import { and, desc, eq, gt, inArray, isNull, sql } from "drizzle-orm";
import { NextResponse } from "next/server";

import { db } from "@/lib/db";
import { bookingOffers, bookings, notifications, riderProfiles } from "@/lib/db/schema";
import { getSession } from "@/lib/auth/session";
import { ACTIVE_STATUSES } from "@/lib/bookings/status";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Polling endpoint backing the real-time UX.
 *
 * Neon (HTTP/TCP) does not provide application-level WebSockets, and Vercel
 * serverless functions cannot hold long-lived sockets reliably, so the clients
 * poll this lightweight endpoint every few seconds. It returns just enough to
 * detect change (status + unread badges + new notifications) and the client then
 * refreshes the server component data. Swap for a managed realtime service later
 * without touching the pages: only this contract has to stay stable.
 */
export async function GET(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "unauthenticated" }, { status: 401 });
  }

  const url = new URL(request.url);
  const since = url.searchParams.get("since");

  const [active] = await db
    .select({
      id: bookings.id,
      status: bookings.status,
      updatedAt: bookings.updatedAt,
      riderId: bookings.riderId,
      riderName: sql<string>`coalesce((select full_name from users u where u.id = ${bookings.riderId}), '')`,
    })
    .from(bookings)
    .where(
      and(
        session.user.role === "RIDER"
          ? eq(bookings.riderId, session.user.id)
          : eq(bookings.customerId, session.user.id),
        inArray(bookings.status, ACTIVE_STATUSES),
      ),
    )
    .orderBy(desc(bookings.createdAt))
    .limit(1);

  const newNotifications = since
    ? await db
        .select({
          id: notifications.id,
          title: notifications.title,
          body: notifications.body,
          type: notifications.type,
          href: notifications.href,
          createdAt: notifications.createdAt,
        })
        .from(notifications)
        .where(and(eq(notifications.userId, session.user.id), gt(notifications.createdAt, new Date(since))))
        .orderBy(desc(notifications.createdAt))
        .limit(5)
    : [];

  const [unread] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(notifications)
    .where(and(eq(notifications.userId, session.user.id), isNull(notifications.readAt)));

  let riderContext: {
    availability: string;
    offers: number;
    riderStatus: string;
  } | null = null;

  if (session.user.role === "RIDER") {
    const [profile] = await db
      .select({ availability: riderProfiles.availability, status: riderProfiles.status })
      .from(riderProfiles)
      .where(eq(riderProfiles.userId, session.user.id))
      .limit(1);

    const [offers] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(bookingOffers)
      .innerJoin(bookings, eq(bookings.id, bookingOffers.bookingId))
      .where(
        and(
          eq(bookingOffers.riderId, session.user.id),
          eq(bookingOffers.status, "PENDING"),
          eq(bookings.status, "SEARCHING"),
        ),
      );

    riderContext = {
      availability: profile?.availability ?? "OFFLINE",
      riderStatus: profile?.status ?? "PENDING",
      offers: offers?.count ?? 0,
    };
  }

  return NextResponse.json(
    {
      serverTime: new Date().toISOString(),
      role: session.user.role,
      activeRide: active ?? null,
      unread: unread?.count ?? 0,
      notifications: newNotifications,
      rider: riderContext,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
