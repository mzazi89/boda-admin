import { NextResponse } from "next/server";

import { getSession } from "@/lib/auth/session";
import { listNotifications, unreadCount } from "@/lib/notifications";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });

  const [notifications, unread] = await Promise.all([
    listNotifications(session.user.id, 12),
    unreadCount(session.user.id),
  ]);

  return NextResponse.json(
    {
      unread,
      notifications: notifications.map((item) => ({
        id: item.id,
        title: item.title,
        body: item.body,
        type: item.type,
        href: item.href,
        createdAt: item.createdAt,
      })),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
