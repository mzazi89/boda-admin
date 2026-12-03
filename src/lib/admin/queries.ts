import "server-only";

import { and, count, desc, eq, gt, gte, inArray, sql, type SQL } from "drizzle-orm";

import { db } from "@/lib/db";
import {
  auditLogs,
  bookings,
  complaints,
  payments,
  riderProfiles,
  riderWallets,
  transactions,
  users,
  withdrawals,
} from "@/lib/db/schema";
import { nairobiStartOfMonth } from "@/lib/utils";

async function rows<T>(query: SQL): Promise<T[]> {
  const result = await db.execute(query);
  return Array.from(result as unknown as T[]);
}

export async function getOverview() {
  const [counts] = await db
    .select({
      customers: sql<number>`(select count(*) from users where role = 'CUSTOMER')::int`,
      riders: sql<number>`(select count(*) from users where role = 'RIDER')::int`,
      approvedRiders: sql<number>`(select count(*) from rider_profiles where status = 'APPROVED')::int`,
      pendingRiders: sql<number>`(select count(*) from rider_profiles where status = 'PENDING')::int`,
      onlineRiders: sql<number>`(select count(*) from rider_profiles where status = 'APPROVED' and availability = 'ONLINE')::int`,
      activeBookings: sql<number>`(select count(*) from bookings where status in ('SEARCHING','RIDER_ASSIGNED','RIDER_ARRIVING','RIDER_ARRIVED','TRIP_STARTED'))::int`,
      completed: sql<number>`(select count(*) from bookings where status = 'TRIP_COMPLETED')::int`,
      cancelled: sql<number>`(select count(*) from bookings where status = 'CANCELLED')::int`,
      revenue: sql<string>`(select coalesce(sum(final_fare),0) from bookings where status = 'TRIP_COMPLETED')::text`,
      commission: sql<string>`(select coalesce(sum(commission_amount),0) from bookings where status = 'TRIP_COMPLETED')::text`,
      riderEarnings: sql<string>`(select coalesce(sum(rider_earnings),0) from bookings where status = 'TRIP_COMPLETED')::text`,
      pendingWithdrawals: sql<string>`(select coalesce(sum(amount),0) from withdrawals where status in ('PENDING','APPROVED'))::text`,
      pendingWithdrawalCount: sql<number>`(select count(*) from withdrawals where status = 'PENDING')::int`,
      cashRevenue: sql<string>`(select coalesce(sum(final_fare),0) from bookings where status = 'TRIP_COMPLETED' and payment_method = 'CASH')::text`,
      mpesaRevenue: sql<string>`(select coalesce(sum(final_fare),0) from bookings where status = 'TRIP_COMPLETED' and payment_method = 'MPESA')::text`,
      openComplaints: sql<number>`(select count(*) from complaints where status in ('OPEN','INVESTIGATING'))::int`,
    })
    .from(sql`(select 1) as x`);

  const daily = await rows<{ day: string; bookings: number; revenue: string }>(sql`
    select to_char(date_trunc('day', created_at at time zone 'Africa/Nairobi'), 'YYYY-MM-DD') as day,
           count(*)::int as bookings,
           coalesce(sum(final_fare) filter (where status = 'TRIP_COMPLETED'), 0)::text as revenue
    from bookings
    where created_at >= now() - interval '14 days'
    group by 1 order by 1
  `);

  const monthly = await rows<{ month: string; revenue: string; commission: string }>(sql`
    select to_char(date_trunc('month', completed_at at time zone 'Africa/Nairobi'), 'Mon YYYY') as month,
           coalesce(sum(final_fare), 0)::text as revenue,
           coalesce(sum(commission_amount), 0)::text as commission
    from bookings
    where status = 'TRIP_COMPLETED' and completed_at is not null
      and completed_at >= now() - interval '6 months'
    group by date_trunc('month', completed_at at time zone 'Africa/Nairobi')
    order by date_trunc('month', completed_at at time zone 'Africa/Nairobi')
  `);

  const growth = await rows<{ month: string; customers: number }>(sql`
    select to_char(date_trunc('month', created_at at time zone 'Africa/Nairobi'), 'Mon') as month,
           count(*)::int as customers
    from users where role = 'CUSTOMER'
    group by date_trunc('month', created_at at time zone 'Africa/Nairobi')
    order by date_trunc('month', created_at at time zone 'Africa/Nairobi') desc
    limit 6
  `);

  const topRiders = await db
    .select({
      id: users.id,
      name: users.fullName,
      reg: riderProfiles.motorbikeRegNo,
      trips: riderProfiles.completedTrips,
      rating: riderProfiles.ratingAvg,
      earnings: sql<string>`coalesce((select sum(rider_earnings) from bookings where rider_id = ${users.id} and status = 'TRIP_COMPLETED'), 0)::text`,
    })
    .from(riderProfiles)
    .innerJoin(users, eq(users.id, riderProfiles.userId))
    .where(eq(riderProfiles.status, "APPROVED"))
    .orderBy(desc(riderProfiles.completedTrips))
    .limit(5);

  return {
    ...counts,
    daily,
    monthly,
    growth: growth.reverse(),
    topRiders,
  };
}

export async function listBookingsForAdmin(filters: { status?: string; q?: string; limit?: number } = {}) {
  const where: SQL[] = [];
  if (filters.status && filters.status !== "ALL") {
    if (filters.status === "ACTIVE") {
      where.push(sql`${bookings.status} in ('SEARCHING','RIDER_ASSIGNED','RIDER_ARRIVING','RIDER_ARRIVED','TRIP_STARTED')`);
    } else {
      where.push(sql`${bookings.status} = ${filters.status}`);
    }
  }
  if (filters.q) {
    where.push(sql`(${bookings.bookingCode} ilike ${`%${filters.q}%`} or ${bookings.pickupLocation} ilike ${`%${filters.q}%`} or ${bookings.destination} ilike ${`%${filters.q}%`})`);
  }

  return db
    .select({
      id: bookings.id,
      code: bookings.bookingCode,
      status: bookings.status,
      pickup: bookings.pickupLocation,
      destination: bookings.destination,
      fare: bookings.finalFare,
      estimated: bookings.estimatedFare,
      method: bookings.paymentMethod,
      createdAt: bookings.createdAt,
      customerName: sql<string>`(select full_name from users u where u.id = ${bookings.customerId})`,
      riderName: sql<string>`(select full_name from users u where u.id = ${bookings.riderId})`,
      paymentStatus: sql<string>`(select status from payments p where p.booking_id = ${bookings.id} order by created_at desc limit 1)`,
    })
    .from(bookings)
    .where(where.length ? and(...where) : undefined)
    .orderBy(desc(bookings.createdAt))
    .limit(filters.limit ?? 50);
}

export async function listRidersForAdmin(filters: { status?: string; q?: string } = {}) {
  const where: SQL[] = [];
  if (filters.status && filters.status !== "ALL") where.push(sql`${riderProfiles.status} = ${filters.status}`);
  if (filters.q) where.push(sql`(${users.fullName} ilike ${`%${filters.q}%`} or ${users.phone} ilike ${`%${filters.q}%`} or ${riderProfiles.motorbikeRegNo} ilike ${`%${filters.q}%`})`);

  return db
    .select({
      id: riderProfiles.userId,
      name: users.fullName,
      phone: users.phone,
      reg: riderProfiles.motorbikeRegNo,
      model: riderProfiles.motorbikeModel,
      status: riderProfiles.status,
      availability: riderProfiles.availability,
      trips: riderProfiles.completedTrips,
      rating: riderProfiles.ratingAvg,
      area: riderProfiles.serviceArea,
      createdAt: riderProfiles.createdAt,
    })
    .from(riderProfiles)
    .innerJoin(users, eq(users.id, riderProfiles.userId))
    .where(where.length ? and(...where) : undefined)
    .orderBy(desc(riderProfiles.createdAt))
    .limit(100);
}

export async function listCustomersForAdmin(filters: { q?: string } = {}) {
  return db
    .select({
      id: users.id,
      name: users.fullName,
      phone: users.phone,
      email: users.email,
      status: users.status,
      createdAt: users.createdAt,
      rides: sql<number>`(select count(*) from bookings b where b.customer_id = ${users.id} and b.status = 'TRIP_COMPLETED')::int`,
      spent: sql<string>`(select coalesce(sum(final_fare),0) from bookings b where b.customer_id = ${users.id} and b.status = 'TRIP_COMPLETED')::text`,
    })
    .from(users)
    .where(
      filters.q
        ? and(eq(users.role, "CUSTOMER"), sql`(${users.fullName} ilike ${`%${filters.q}%`} or ${users.phone} ilike ${`%${filters.q}%`})`)
        : eq(users.role, "CUSTOMER"),
    )
    .orderBy(desc(users.createdAt))
    .limit(100);
}

export async function getFinanceSummary() {
  const monthStart = nairobiStartOfMonth();
  const [summary] = await db
    .select({
      mpesaPaid: sql<string>`(select coalesce(sum(amount),0) from payments where method = 'MPESA' and status = 'PAID')::text`,
      cashPaid: sql<string>`(select coalesce(sum(amount),0) from payments where method = 'CASH' and status = 'PAID')::text`,
      refunded: sql<string>`(select coalesce(sum(amount),0) from payments where status = 'REFUNDED')::text`,
      failed: sql<string>`(select count(*) from payments where status = 'FAILED')::int`,
      withdrawalsPaid: sql<string>`(select coalesce(sum(amount),0) from withdrawals where status = 'PAID')::text`,
      withdrawalsPending: sql<string>`(select coalesce(sum(amount),0) from withdrawals where status in ('PENDING','APPROVED'))::text`,
      outstanding: sql<string>`(select coalesce(sum(outstanding_commission),0) from rider_wallets)::text`,
      commissionDue: sql<string>`(select coalesce(sum(outstanding_commission),0) from rider_wallets where outstanding_commission > 0)::text`,
      monthCommission: sql<string>`(select coalesce(sum(commission_amount),0) from bookings where status = 'TRIP_COMPLETED' and completed_at >= ${monthStart.toISOString()}::timestamptz)::text`,
      monthRevenue: sql<string>`(select coalesce(sum(final_fare),0) from bookings where status = 'TRIP_COMPLETED' and completed_at >= ${monthStart.toISOString()}::timestamptz)::text`,
    })
    .from(sql`(select 1) as x`);

  const recentPayments = await db
    .select({
      id: payments.id,
      bookingId: payments.bookingId,
      method: payments.method,
      status: payments.status,
      amount: payments.amount,
      receipt: payments.mpesaReceipt,
      createdAt: payments.createdAt,
      code: bookings.bookingCode,
    })
    .from(payments)
    .innerJoin(bookings, eq(bookings.id, payments.bookingId))
    .orderBy(desc(payments.createdAt))
    .limit(20);

  const commissionDebtors = await db
    .select({
      riderId: riderWallets.riderId,
      riderName: users.fullName,
      phone: users.phone,
      outstanding: riderWallets.outstandingCommission,
      available: riderWallets.availableBalance,
    })
    .from(riderWallets)
    .innerJoin(users, eq(users.id, riderWallets.riderId))
    .where(gt(riderWallets.outstandingCommission, "0"))
    .orderBy(desc(riderWallets.outstandingCommission))
    .limit(30);

  return { ...summary, recentPayments, commissionDebtors };
}

export async function listWithdrawalsForAdmin(status?: string) {
  return db
    .select({
      id: withdrawals.id,
      reference: withdrawals.reference,
      amount: withdrawals.amount,
      status: withdrawals.status,
      phone: withdrawals.destinationPhone,
      requestedAt: withdrawals.requestedAt,
      riderName: users.fullName,
      riderId: withdrawals.riderId,
    })
    .from(withdrawals)
    .innerJoin(users, eq(users.id, withdrawals.riderId))
    .where(status && status !== "ALL" ? eq(withdrawals.status, status as "PENDING") : undefined)
    .orderBy(desc(withdrawals.requestedAt))
    .limit(60);
}

export async function listComplaintsForAdmin() {
  return db
    .select({
      id: complaints.id,
      reference: complaints.reference,
      subject: complaints.subject,
      description: complaints.description,
      status: complaints.status,
      priority: complaints.priority,
      category: complaints.category,
      createdAt: complaints.createdAt,
      customerName: users.fullName,
      phone: users.phone,
    })
    .from(complaints)
    .innerJoin(users, eq(users.id, complaints.customerId))
    .orderBy(desc(complaints.createdAt))
    .limit(60);
}

export async function listStaffForAdmin() {
  return db
    .select({
      id: users.id,
      name: users.fullName,
      phone: users.phone,
      email: users.email,
      role: users.role,
      status: users.status,
      lastLoginAt: users.lastLoginAt,
      createdAt: users.createdAt,
    })
    .from(users)
    .where(inArray(users.role, ["SUPER_ADMIN", "ADMIN", "SUPPORT", "FINANCE"]))
    .orderBy(desc(users.createdAt));
}

export async function listAuditForAdmin(limit = 60) {
  return db
    .select({
      id: auditLogs.id,
      action: auditLogs.action,
      entityType: auditLogs.entityType,
      entityId: auditLogs.entityId,
      description: auditLogs.description,
      createdAt: auditLogs.createdAt,
      actorName: sql<string>`(select full_name from users u where u.id = ${auditLogs.actorId})`,
      actorRole: auditLogs.actorRole,
    })
    .from(auditLogs)
    .orderBy(desc(auditLogs.createdAt))
    .limit(limit);
}

export async function listLedgerForAdmin(limit = 60) {
  return db
    .select({
      id: transactions.id,
      type: transactions.type,
      direction: transactions.direction,
      amount: transactions.amount,
      description: transactions.description,
      createdAt: transactions.createdAt,
      userName: sql<string>`(select full_name from users u where u.id = ${transactions.userId})`,
    })
    .from(transactions)
    .orderBy(desc(transactions.createdAt))
    .limit(limit);
}

export async function recentBookingCount() {
  const [row] = await db.select({ value: count() }).from(bookings).where(gte(bookings.createdAt, new Date(Date.now() - 86400000)));
  return Number(row?.value ?? 0);
}
