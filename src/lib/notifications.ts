import "server-only";

import { and, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { db, type Database } from "@/lib/db";
import { notifications, users } from "@/lib/db/schema";

export type NotificationType =
  | "RIDE_REQUEST"
  | "RIDE_ACCEPTED"
  | "RIDER_ARRIVING"
  | "RIDER_ARRIVED"
  | "RIDE_STARTED"
  | "RIDE_COMPLETED"
  | "RIDE_CANCELLED"
  | "PAYMENT"
  | "WITHDRAWAL"
  | "ACCOUNT"
  | "SYSTEM";

type DbLike = Pick<Database, "insert" | "select" | "update">;

export interface NotifyInput {
  userId: string;
  title: string;
  body: string;
  type?: NotificationType;
  href?: string;
  data?: Record<string, unknown>;
}

export async function notify(input: NotifyInput, tx?: DbLike): Promise<void> {
  try {
    await (tx ?? db).insert(notifications).values({
      userId: input.userId,
      title: input.title,
      body: input.body,
      type: input.type ?? "SYSTEM",
      href: input.href ?? null,
      data: input.data ?? null,
    });
  } catch (error) {
    console.error("[notify] failed", error);
  }
}

export async function notifyMany(inputs: NotifyInput[], tx?: DbLike): Promise<void> {
  if (inputs.length === 0) return;
  try {
    await (tx ?? db).insert(notifications).values(
      inputs.map((input) => ({
        userId: input.userId,
        title: input.title,
        body: input.body,
        type: input.type ?? "SYSTEM",
        href: input.href ?? null,
        data: input.data ?? null,
      })),
    );
  } catch (error) {
    console.error("[notifyMany] failed", error);
  }
}

/** Fan out an operational alert to every active staff member with a given role set. */
export async function notifyStaff(
  input: Omit<NotifyInput, "userId">,
  roles: Array<"SUPER_ADMIN" | "ADMIN" | "SUPPORT" | "FINANCE"> = ["SUPER_ADMIN", "ADMIN"],
  tx?: DbLike,
): Promise<void> {
  const rows = await (tx ?? db)
    .select({ id: users.id })
    .from(users)
    .where(and(inArray(users.role, roles), eq(users.status, "ACTIVE")));
  await notifyMany(
    rows.map((row) => ({ ...input, userId: row.id })),
    tx,
  );
}

export async function listNotifications(userId: string, limit = 15) {
  return db
    .select()
    .from(notifications)
    .where(eq(notifications.userId, userId))
    .orderBy(desc(notifications.createdAt))
    .limit(limit);
}

export async function unreadCount(userId: string): Promise<number> {
  const [row] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(notifications)
    .where(and(eq(notifications.userId, userId), isNull(notifications.readAt)));
  return row?.count ?? 0;
}

export async function markAllRead(userId: string): Promise<void> {
  await db
    .update(notifications)
    .set({ readAt: new Date() })
    .where(and(eq(notifications.userId, userId), isNull(notifications.readAt)));
}

export async function markRead(userId: string, notificationId: string): Promise<void> {
  await db
    .update(notifications)
    .set({ readAt: new Date() })
    .where(and(eq(notifications.userId, userId), eq(notifications.id, notificationId)));
}

/** Latest notification timestamp - used by the polling client as a change signal. */
export async function notificationVersion(userId: string): Promise<string> {
  const [row] = await db
    .select({ latest: sql<string>`coalesce(max(${notifications.createdAt})::text, '')` })
    .from(notifications)
    .where(eq(notifications.userId, userId));
  return row?.latest ?? "";
}
