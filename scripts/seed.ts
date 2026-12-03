/**
 * Development seed.
 *
 * Creates a complete, realistic data set: staff, riders (approved/pending/
 * rejected/suspended), customers, 60 days of completed rides with payments and
 * ledger entries, live rides in several states, withdrawals, complaints, ratings
 * and notifications.
 *
 * Safe to re-run: pass --force to wipe the seed tables first.
 */
import { config } from "dotenv";
import bcrypt from "bcryptjs";
import { drizzle } from "drizzle-orm/postgres-js";
import { sql } from "drizzle-orm";
import postgres from "postgres";

import * as schema from "../src/lib/db/schema";
import { estimateFare, splitCommission, money } from "../src/lib/money";
import { derivePickupCodeForSeed } from "./seed-helpers";

config({ path: ".env.local" });
config({ path: ".env" });

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is missing. Configure .env.local first.");
  process.exit(1);
}

const client = postgres(url, {
  max: 4,
  prepare: false,
  ssl: /neon\.tech/.test(url) ? "require" : undefined,
});
const db = drizzle(client, { schema });

const hashCache = new Map<string, string>();
async function hash(password: string) {
  if (!hashCache.has(password)) hashCache.set(password, await bcrypt.hash(password, 10));
  return hashCache.get(password)!;
}

function daysAgo(days: number, hour = 9, minute = 15): Date {
  const date = new Date();
  date.setDate(date.getDate() - days);
  date.setHours(hour, minute, 0, 0);
  return date;
}

function pick<T>(items: readonly T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

const KENYAN_NAMES = [
  "Brian Kamau", "Mercy Wanjiru", "Dennis Ochieng", "Aisha Mohamed", "Joyce Muthoni",
  "Samuel Kiptoo", "Esther Njeri", "Victor Omondi", "Lilian Achieng", "Moses Wekesa",
  "Ruth Nyambura", "Peter Maina", "Caroline Atieno", "Joseph Mutiso", "Zainab Ali",
] as const;

const RIDER_DATA = [
  { name: "John Mwangi", phone: "254712000101", reg: "KMFA 123B", model: "Boxer BM 150", area: "Nairobi CBD", status: "APPROVED", online: true },
  { name: "David Otieno", phone: "254712000102", reg: "KMFB 456C", model: "Bajaj CT 100", area: "Westlands", status: "APPROVED", online: true },
  { name: "Ali Hassan", phone: "254712000103", reg: "KMFC 789D", model: "Honda CG 125", area: "Eastleigh", status: "APPROVED", online: true },
  { name: "Stephen Kariuki", phone: "254712000104", reg: "KMFD 234E", model: "TVS HLX 125", area: "Kasarani", status: "APPROVED", online: false },
  { name: "Michael Odhiambo", phone: "254712000105", reg: "KMFE 567F", model: "Boxer BM 150", area: "Embakasi", status: "APPROVED", online: false },
  { name: "Isaac Njoroge", phone: "254712000106", reg: "KMFF 890G", model: "Haojue HJ150", area: "Karen", status: "PENDING", online: false },
  { name: "Fredrick Wekesa", phone: "254712000107", reg: "KMFG 112H", model: "Bajaj Pulsar 150", area: "Thika Road", status: "REJECTED", online: false },
  { name: "Collins Barasa", phone: "254712000108", reg: "KMFH 345J", model: "TVS Apache 160", area: "Ngong Road", status: "SUSPENDED", online: false },
] as const;

const CUSTOMER_DATA = [
  "Wanjiku Kamau", "Brian Kimani", "Fatuma Abdullahi", "Kevin Omondi", "Naomi Chebet",
  "George Mwenda", "Sarah Achieng", "Daniel Kiptoo", "Rehema Said", "Anthony Ndegwa",
] as const;

const ROUTES = [
  ["Kenyatta Avenue, outside Bata, Nairobi CBD", "Westgate Mall, Westlands"],
  ["Kasarani Stadium gate C", "Roysambu Stage"],
  ["Yaya Centre, Argwings Kodhek", "Junction Mall, Ngong Road"],
  ["Gikomba Market main gate", "Kariobangi Roundabout"],
  ["Nyayo Stadium, Langata Road", "Galleria Mall, Karen"],
  ["Embakasi Pipeline Stage", "JKIA Terminal 1A"],
  ["Thika Road Mall (TRM)", "Kahawa Wendani Stage"],
  ["Allsops Stage, Thika Road", "Ridgeways, Kiambu Road"],
  ["Tom Mboya Street, Odeon Cinema", "Kilimani, Yaya"],
  ["Donholm Phase 5", "Buruburu Shopping Centre"],
] as const;

const INSTRUCTIONS = [
  "I am at the shop with a green gate, call when you arrive.",
  "Carrying one small bag, helmet needed.",
  "Please come to the back entrance, main gate is closed.",
  null,
  null,
  "Rush — I have a meeting at 9.",
];

async function main() {
  const force = process.argv.includes("--force");

  const [{ count }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(schema.users);

  if (count > 0 && !force) {
    console.log(
      `Database already has ${count} users. Re-run with --force to wipe and reseed:\n  npm run db:seed -- --force`,
    );
    await client.end();
    return;
  }

  if (force) {
    console.log("→ Clearing existing data …");
    await db.execute(sql`
      truncate table
        audit_logs, notifications, complaints, ratings, transactions, withdrawals,
        payments, ride_otp, booking_status_history, booking_offers, bookings,
        rider_documents, rider_wallets, rider_profiles, customer_profiles,
        staff_profiles, password_reset_tokens, uploads, users, platform_settings
      restart identity cascade
    `);
  }

  console.log("→ Seeding platform settings …");
  await db.insert(schema.platformSettings).values({
    id: "default",
    platformName: "BodaGo",
    supportPhone: "254741388986",
    supportEmail: "bodagataka@gmail.com",
    supportWhatsapp: "254741388986",
    contactAddress: "Nairobi, Kenya",
    baseFare: "50.00",
    perKmFare: "30.00",
    minimumFare: "80.00",
    commissionType: "PERCENTAGE",
    commissionValue: "1.00",
    maxOutstandingCommission: "200.00",
    cancellationFee: "50.00",
    cancellationWindowMinutes: 2,
    paymentMethods: { mpesa: true, cash: true },
    operatingHours: { open: "05:00", close: "23:30", alwaysOpen: false },
    serviceAreas: [
      "Nairobi CBD", "Westlands", "Kilimani", "Kasarani", "Embakasi",
      "Karen", "Thika Road", "Ngong Road", "Eastleigh",
    ],
    notifications: { customerSms: true, riderSms: true, emailAlerts: true, push: true },
  });

  console.log("→ Seeding staff …");
  const staffSeed = [
    { name: "Peter Njoroge", phone: "254700111222", email: "owner@bodago.co.ke", role: "SUPER_ADMIN" as const, title: "Founder & Owner", password: "Owner@2025" },
    { name: "Grace Wambui", phone: "254700111333", email: "admin@bodago.co.ke", role: "ADMIN" as const, title: "Operations Manager", password: "Admin@2025" },
    { name: "Kevin Otieno", phone: "254700111444", email: "support@bodago.co.ke", role: "SUPPORT" as const, title: "Support Agent", password: "Support@2025" },
    { name: "Faith Chebet", phone: "254700111555", email: "finance@bodago.co.ke", role: "FINANCE" as const, title: "Finance Officer", password: "Finance@2025" },
  ];

  const staffIds: Record<string, string> = {};

  for (const staff of staffSeed) {
    const [user] = await db
      .insert(schema.users)
      .values({
        role: staff.role,
        fullName: staff.name,
        phone: staff.phone,
        email: staff.email,
        passwordHash: await hash(staff.password),
        status: "ACTIVE",
      })
      .returning({ id: schema.users.id });

    staffIds[staff.role] = user.id;

    await db.insert(schema.staffProfiles).values({
      userId: user.id,
      jobTitle: staff.title,
      department: staff.role === "FINANCE" ? "Finance" : "Operations",
      permissions: [],
    });
  }

  console.log("→ Seeding riders …");
  const riderIds: Array<{ userId: string; profileId: string; status: string; online: boolean; name: string }> = [];

  for (const [index, rider] of RIDER_DATA.entries()) {
    const [user] = await db
      .insert(schema.users)
      .values({
        role: "RIDER",
        fullName: rider.name,
        phone: rider.phone,
        email: `${rider.name.split(" ")[0].toLowerCase()}@riders.bodago.co.ke`,
        passwordHash: await hash("Rider@2025"),
        status: rider.status === "SUSPENDED" ? "SUSPENDED" : "ACTIVE",
      })
      .returning({ id: schema.users.id });

    const [profile] = await db
      .insert(schema.riderProfiles)
      .values({
        userId: user.id,
        nationalId: `${20000000 + index * 137}`,
        motorbikeRegNo: rider.reg,
        motorbikeModel: rider.model,
        profilePhotoUrl: null,
        serviceArea: rider.area,
        status: rider.status,
        availability: rider.online ? "ONLINE" : "OFFLINE",
        ratingAvg: (4.3 + Math.random() * 0.7).toFixed(2),
        ratingCount: 0,
        completedTrips: 0,
        approvedAt: rider.status === "APPROVED" ? daysAgo(90) : null,
        approvedBy: rider.status === "APPROVED" ? staffIds.SUPER_ADMIN : null,
        rejectionReason: rider.status === "REJECTED" ? "Driving licence expired — please upload the renewed copy." : null,
        lastOnlineAt: rider.online ? new Date() : null,
      })
      .returning({ id: schema.riderProfiles.id });

    await db.insert(schema.riderWallets).values({ riderId: user.id });

    const documents = [
      { type: "NATIONAL_ID" as const, status: rider.status === "PENDING" ? "PENDING" as const : "VERIFIED" as const },
      { type: "DRIVING_LICENCE" as const, status: rider.status === "REJECTED" ? "REJECTED" as const : rider.status === "PENDING" ? "PENDING" as const : "VERIFIED" as const },
      { type: "MOTORBIKE_PHOTO" as const, status: rider.status === "PENDING" ? "PENDING" as const : "VERIFIED" as const },
    ];

    for (const doc of documents) {
      await db.insert(schema.riderDocuments).values({
        riderId: profile.id,
        type: doc.type,
        fileUrl: `/api/files/seed-${doc.type.toLowerCase()}`,
        fileName: `${doc.type.toLowerCase()}.pdf`,
        mimeType: "application/pdf",
        sizeBytes: 180_000,
        status: doc.status,
        reviewedBy: doc.status === "PENDING" ? null : staffIds.SUPER_ADMIN,
        reviewedAt: doc.status === "PENDING" ? null : daysAgo(80),
        reviewNotes: doc.status === "REJECTED" ? "Licence expired on 12/2024." : null,
      });
    }

    riderIds.push({ userId: user.id, profileId: profile.id, status: rider.status, online: rider.online, name: rider.name });
  }

  console.log("→ Seeding customers …");
  const customerIds: string[] = [];

  for (const [index, name] of CUSTOMER_DATA.entries()) {
    const [user] = await db
      .insert(schema.users)
      .values({
        role: "CUSTOMER",
        fullName: name,
        phone: `254722000${String(101 + index)}`.slice(0, 12),
        email: index % 2 === 0 ? `${name.split(" ")[0].toLowerCase()}@example.co.ke` : null,
        passwordHash: await hash("Customer@2025"),
        status: "ACTIVE",
      })
      .returning({ id: schema.users.id });

    await db.insert(schema.customerProfiles).values({
      userId: user.id,
      defaultPickup: ROUTES[index % ROUTES.length][0],
      totalRides: 0,
    });

    customerIds.push(user.id);
  }

  // Demo customer gets a stable phone number for the login shortcut.
  await db
    .update(schema.users)
    .set({ phone: "254722000101" })
    .where(sql`${schema.users.id} = ${customerIds[0]}`);

  console.log("→ Seeding 60 days of completed rides …");
  const approvedRiders = riderIds.filter((r) => r.status === "APPROVED");
  const commissionValue = "1.00";
  const earningsByRider = new Map<string, { available: number; lifetime: number; outstanding?: number }>();

  let bookingCounter = 1000;

  for (let day = 59; day >= 0; day -= 1) {
    const ridesToday = day < 14 ? 2 + Math.floor(Math.random() * 4) : 1 + Math.floor(Math.random() * 3);

    for (let i = 0; i < ridesToday; i += 1) {
      const rider = pick(approvedRiders);
      const customerId = pick(customerIds);
      const route = pick(ROUTES);
      const distance = Number((2 + Math.random() * 12).toFixed(1));
      const fare = estimateFare(
        { baseFare: "50.00", perKmFare: "30.00", minimumFare: "80.00" },
        "ELECTRIC",
        distance,
      );
      const finalFare = money(Number(fare.total) + (Math.random() > 0.7 ? 20 : 0));
      const split = splitCommission(finalFare, "PERCENTAGE", commissionValue);
      const method = Math.random() > 0.35 ? "MPESA" : "CASH";
      const createdAt = daysAgo(day, 6 + Math.floor(Math.random() * 15), Math.floor(Math.random() * 59));
      const completedAt = new Date(createdAt.getTime() + (12 + Math.random() * 30) * 60_000);
      bookingCounter += 1;

      const [booking] = await db
        .insert(schema.bookings)
        .values({
          bookingCode: `BK-${bookingCounter.toString(36).toUpperCase()}`,
          customerId,
          riderId: rider.userId,
          rideType: "ELECTRIC",
          pickupLocation: route[0],
          destination: route[1],
          instructions: pick(INSTRUCTIONS),
          distanceKm: distance.toFixed(2),
          paymentMethod: method,
          status: "TRIP_COMPLETED",
          estimatedFare: fare.total,
          finalFare: split.fare,
          commissionAmount: split.commissionAmount,
          riderEarnings: split.riderEarnings,
          acceptedAt: new Date(createdAt.getTime() + 45_000),
          arrivedAt: new Date(createdAt.getTime() + 5 * 60_000),
          startedAt: new Date(createdAt.getTime() + 7 * 60_000),
          completedAt,
          customerConfirmedAt: completedAt,
          otpVerifiedAt: new Date(createdAt.getTime() + 7 * 60_000),
          createdAt,
          updatedAt: completedAt,
        })
        .returning({ id: schema.bookings.id });

      await db.insert(schema.bookingStatusHistory).values([
        { bookingId: booking.id, status: "SEARCHING", note: "Ride requested", actorId: customerId, actorRole: "CUSTOMER", createdAt },
        { bookingId: booking.id, status: "RIDER_ASSIGNED", note: "Rider accepted", actorId: rider.userId, actorRole: "RIDER", createdAt: new Date(createdAt.getTime() + 45_000) },
        { bookingId: booking.id, status: "TRIP_STARTED", note: "Pickup code verified", actorId: rider.userId, actorRole: "RIDER", createdAt: new Date(createdAt.getTime() + 7 * 60_000) },
        { bookingId: booking.id, status: "TRIP_COMPLETED", note: "Trip completed", actorId: rider.userId, actorRole: "RIDER", createdAt: completedAt },
      ]);

      const [payment] = await db
        .insert(schema.payments)
        .values({
          bookingId: booking.id,
          method,
          status: "PAID",
          amount: split.fare,
          phone: "254722000101",
          mpesaReceipt: method === "MPESA" ? `Q${Math.random().toString(36).slice(2, 10).toUpperCase()}` : null,
          paidAt: completedAt,
          resultCode: 0,
          resultDesc: method === "MPESA" ? "The service request is processed successfully." : "Cash collected by rider",
        })
        .returning({ id: schema.payments.id });

      await db.insert(schema.transactions).values({
        userId: customerId,
        bookingId: booking.id,
        paymentId: payment.id,
        type: "RIDE_PAYMENT",
        direction: "DEBIT",
        amount: split.fare,
        description: `${method === "MPESA" ? "M-Pesa" : "Cash"} fare for ${`BK-${bookingCounter.toString(36).toUpperCase()}`}`,
        reference: `BK-${bookingCounter.toString(36).toUpperCase()}`,
        createdAt: completedAt,
      });

      if (method === "MPESA") {
        await db.insert(schema.transactions).values({
          userId: rider.userId,
          bookingId: booking.id,
          paymentId: payment.id,
          type: "RIDER_EARNING",
          direction: "CREDIT",
          amount: split.riderEarnings,
          description: `Earning for BK-${bookingCounter.toString(36).toUpperCase()}`,
          reference: `BK-${bookingCounter.toString(36).toUpperCase()}`,
          createdAt: completedAt,
        });
      } else {
        await db.insert(schema.transactions).values({
          userId: rider.userId,
          bookingId: booking.id,
          type: "PLATFORM_COMMISSION",
          direction: "DEBIT",
          amount: split.commissionAmount,
          description: `Commission owed on cash ride BK-${bookingCounter.toString(36).toUpperCase()}`,
          reference: `BK-${bookingCounter.toString(36).toUpperCase()}`,
          createdAt: completedAt,
        });
      }

      const running = earningsByRider.get(rider.userId) ?? { available: 0, lifetime: 0 };
      if (method === "MPESA") running.available += Number(split.riderEarnings);
      else running.outstanding = (running.outstanding ?? 0) + Number(split.commissionAmount);
      running.lifetime += Number(split.riderEarnings);
      earningsByRider.set(rider.userId, running);

      if (Math.random() > 0.45) {
        await db.insert(schema.ratings).values({
          bookingId: booking.id,
          raterId: customerId,
          rateeId: rider.userId,
          raterRole: "CUSTOMER",
          stars: Math.random() > 0.15 ? 5 : 4,
          comment: pick(["Very professional, helmet provided.", "Quick and safe ride.", "Polite and punctual.", null]),
          createdAt: completedAt,
        });
      }
    }
  }

  console.log("→ Updating rider wallets, trip counts and ratings …");
  for (const rider of riderIds) {
    const [stats] = await db
      .select({
        trips: sql<number>`count(*)::int`,
        avg: sql<string>`coalesce(round(avg(${schema.ratings.stars})::numeric, 2), '5.00')`,
        ratingCount: sql<number>`count(${schema.ratings.id})::int`,
      })
      .from(schema.bookings)
      .leftJoin(schema.ratings, sql`${schema.ratings.bookingId} = ${schema.bookings.id}`)
      .where(sql`${schema.bookings.riderId} = ${rider.userId} and ${schema.bookings.status} = 'TRIP_COMPLETED'`);

    const earnings = earningsByRider.get(rider.userId) ?? { available: 0, lifetime: 0 };

    await db
      .update(schema.riderProfiles)
      .set({
        completedTrips: stats?.trips ?? 0,
        ratingAvg: stats?.avg ?? "5.00",
        ratingCount: stats?.ratingCount ?? 0,
      })
      .where(sql`${schema.riderProfiles.userId} = ${rider.userId}`);

    await db
      .update(schema.riderWallets)
      .set({
        availableBalance: Math.max(earnings.available, 0).toFixed(2),
        lifetimeEarnings: earnings.lifetime.toFixed(2),
      })
      .where(sql`${schema.riderWallets.riderId} = ${rider.userId}`);
  }

  console.log("→ Seeding live rides …");
  const liveRider = approvedRiders[0];
  const secondRider = approvedRiders[1];

  // 1. Searching (offers to online riders)
  const [searching] = await db
    .insert(schema.bookings)
    .values({
      bookingCode: "BK-SRCH01",
      customerId: customerIds[1],
      rideType: "ELECTRIC",
      pickupLocation: "Kenyatta Avenue, outside Bata, Nairobi CBD",
      destination: "Westgate Mall, Westlands",
      instructions: "Call when you reach the Bata shop.",
      distanceKm: "4.20",
      paymentMethod: "MPESA",
      status: "SEARCHING",
      estimatedFare: "176.00",
      createdAt: new Date(Date.now() - 2 * 60_000),
    })
    .returning({ id: schema.bookings.id });

  await db.insert(schema.bookingStatusHistory).values({
    bookingId: searching.id,
    status: "SEARCHING",
    note: "Ride requested",
    actorId: customerIds[1],
    actorRole: "CUSTOMER",
  });

  for (const rider of riderIds.filter((r) => r.online)) {
    await db.insert(schema.bookingOffers).values({
      bookingId: searching.id,
      riderId: rider.userId,
      status: "PENDING",
    });
  }

  await db.insert(schema.rideOtp).values({
    bookingId: searching.id,
    codeHash: "seed-placeholder-hash",
    codeCipher: Buffer.from("seed").toString("base64"),
    expiresAt: new Date(Date.now() + 4 * 3600_000),
  });

  // 2. Rider assigned, rider arriving
  const [assigned] = await db
    .insert(schema.bookings)
    .values({
      bookingCode: "BK-LIVE02",
      customerId: customerIds[2],
      riderId: liveRider.userId,
      rideType: "NORMAL",
      pickupLocation: "Yaya Centre, Argwings Kodhek Road",
      destination: "Junction Mall, Ngong Road",
      instructions: "I am at the main entrance with a blue jacket.",
      distanceKm: "3.80",
      paymentMethod: "CASH",
      status: "RIDER_ARRIVING",
      estimatedFare: "220.00",
      acceptedAt: new Date(Date.now() - 4 * 60_000),
      createdAt: new Date(Date.now() - 6 * 60_000),
    })
    .returning({ id: schema.bookings.id });

  const assignedCode = derivePickupCodeForSeed(assigned.id);
  await db.insert(schema.rideOtp).values({
    bookingId: assigned.id,
    codeHash: assignedCode.hash,
    codeCipher: assignedCode.cipher,
    expiresAt: new Date(Date.now() + 4 * 3600_000),
  });

  await db.insert(schema.bookingStatusHistory).values([
    { bookingId: assigned.id, status: "SEARCHING", note: "Ride requested", actorId: customerIds[2], actorRole: "CUSTOMER", createdAt: new Date(Date.now() - 6 * 60_000) },
    { bookingId: assigned.id, status: "RIDER_ASSIGNED", note: "Rider accepted", actorId: liveRider.userId, actorRole: "RIDER", createdAt: new Date(Date.now() - 4 * 60_000) },
    { bookingId: assigned.id, status: "RIDER_ARRIVING", note: "Rider on the way", actorId: liveRider.userId, actorRole: "RIDER", createdAt: new Date(Date.now() - 3 * 60_000) },
  ]);

  await db.insert(schema.bookingOffers).values([
    { bookingId: assigned.id, riderId: liveRider.userId, status: "ACCEPTED", respondedAt: new Date(Date.now() - 4 * 60_000) },
    { bookingId: assigned.id, riderId: secondRider.userId, status: "EXPIRED", respondedAt: new Date(Date.now() - 4 * 60_000) },
  ]);

  // 3. Trip started with rider #3
  const [started] = await db
    .insert(schema.bookings)
    .values({
      bookingCode: "BK-LIVE03",
      customerId: customerIds[3],
      riderId: approvedRiders[2].userId,
      rideType: "ELECTRIC",
      pickupLocation: "Kasarani Stadium gate C",
      destination: "Roysambu Stage",
      paymentMethod: "MPESA",
      status: "TRIP_STARTED",
      distanceKm: "5.10",
      estimatedFare: "203.00",
      acceptedAt: new Date(Date.now() - 25 * 60_000),
      arrivedAt: new Date(Date.now() - 12 * 60_000),
      startedAt: new Date(Date.now() - 9 * 60_000),
      otpVerifiedAt: new Date(Date.now() - 9 * 60_000),
      createdAt: new Date(Date.now() - 30 * 60_000),
    })
    .returning({ id: schema.bookings.id });

  await db.insert(schema.rideOtp).values({
    bookingId: started.id,
    codeHash: "seed-placeholder-hash-2",
    codeCipher: Buffer.from("seed2").toString("base64"),
    verifiedAt: new Date(Date.now() - 9 * 60_000),
    expiresAt: new Date(Date.now() + 4 * 3600_000),
  });

  await db.insert(schema.bookingStatusHistory).values([
    { bookingId: started.id, status: "SEARCHING", note: "Ride requested", actorId: customerIds[3], actorRole: "CUSTOMER", createdAt: new Date(Date.now() - 30 * 60_000) },
    { bookingId: started.id, status: "RIDER_ASSIGNED", note: "Rider accepted", actorId: approvedRiders[2].userId, actorRole: "RIDER", createdAt: new Date(Date.now() - 25 * 60_000) },
    { bookingId: started.id, status: "RIDER_ARRIVED", note: "Rider arrived", actorId: approvedRiders[2].userId, actorRole: "RIDER", createdAt: new Date(Date.now() - 12 * 60_000) },
    { bookingId: started.id, status: "TRIP_STARTED", note: "Pickup code verified", actorId: approvedRiders[2].userId, actorRole: "RIDER", createdAt: new Date(Date.now() - 9 * 60_000) },
  ]);

  // 4. Cancelled rides
  await db.insert(schema.bookings).values([
    {
      bookingCode: "BK-CANC01",
      customerId: customerIds[4],
      riderId: approvedRiders[3].userId,
      rideType: "ELECTRIC",
      pickupLocation: "Gikomba Market main gate",
      destination: "Kariobangi Roundabout",
      paymentMethod: "CASH",
      status: "CANCELLED",
      estimatedFare: "140.00",
      cancellationFee: "50.00",
      cancellationReason: "Plans changed",
      cancelledBy: customerIds[4],
      acceptedAt: daysAgo(3, 10, 5),
      cancelledAt: daysAgo(3, 10, 12),
      createdAt: daysAgo(3, 10, 0),
    },
    {
      bookingCode: "BK-CANC02",
      customerId: customerIds[5],
      rideType: "ELECTRIC",
      pickupLocation: "Donholm Phase 5",
      destination: "Buruburu Shopping Centre",
      paymentMethod: "MPESA",
      status: "CANCELLED",
      estimatedFare: "120.00",
      cancellationReason: "No rider available in the area",
      cancelledBy: customerIds[5],
      cancelledAt: daysAgo(6, 18, 30),
      createdAt: daysAgo(6, 18, 22),
      cancellationFee: "0.00",
    },
  ]);

  console.log("→ Seeding withdrawals …");
  const walletRider1 = approvedRiders[0];
  const walletRider2 = approvedRiders[1];

  await db.insert(schema.withdrawals).values([
    {
      reference: "WD-8F3K2A",
      riderId: walletRider1.userId,
      amount: "1500.00",
      method: "MPESA",
      destinationPhone: "254712000101",
      status: "PENDING",
      requestedAt: daysAgo(0, 8, 20),
    },
    {
      reference: "WD-7H2J9B",
      riderId: walletRider2.userId,
      amount: "800.00",
      method: "MPESA",
      destinationPhone: "254712000102",
      status: "APPROVED",
      requestedAt: daysAgo(1, 17, 5),
      processedAt: daysAgo(1, 18, 0),
      processedBy: staffIds.FINANCE,
    },
    {
      reference: "WD-6G1H8C",
      riderId: walletRider1.userId,
      amount: "2200.00",
      method: "MPESA",
      destinationPhone: "254712000101",
      status: "PAID",
      requestedAt: daysAgo(8, 9, 0),
      processedAt: daysAgo(8, 11, 30),
      processedBy: staffIds.FINANCE,
      payoutReference: "QK47HD82LM",
    },
    {
      reference: "WD-5F0G7D",
      riderId: approvedRiders[2].userId,
      amount: "5000.00",
      method: "MPESA",
      destinationPhone: "254712000103",
      status: "REJECTED",
      requestedAt: daysAgo(4, 12, 0),
      processedAt: daysAgo(4, 13, 0),
      processedBy: staffIds.FINANCE,
      rejectionReason: "Amount exceeds available balance after cash commission deductions.",
    },
  ]);

  await db
    .update(schema.riderWallets)
    .set({ pendingWithdrawal: "2300.00" })
    .where(sql`${schema.riderWallets.riderId} in (${walletRider1.userId}, ${walletRider2.userId})`);

  console.log("→ Seeding complaints …");
  await db.insert(schema.complaints).values([
    {
      reference: "CP-9K2L1",
      bookingId: assigned.id,
      customerId: customerIds[2],
      category: "RIDER_CONDUCT",
      subject: "Rider was on the phone during the trip",
      description:
        "The rider kept answering calls while riding along Ngong Road. I felt unsafe and asked him to stop twice.",
      status: "OPEN",
      priority: "HIGH",
      createdAt: daysAgo(1, 9, 30),
    },
    {
      reference: "CP-8J1K0",
      customerId: customerIds[6],
      category: "PAYMENT",
      subject: "Charged twice for the same ride",
      description:
        "I paid KES 260 by M-Pesa and the app still showed payment pending. Please check my account.",
      status: "INVESTIGATING",
      priority: "NORMAL",
      assignedTo: staffIds.FINANCE,
      createdAt: daysAgo(4, 15, 10),
    },
    {
      reference: "CP-7H0J9",
      customerId: customerIds[7],
      category: "APP_ISSUE",
      subject: "Pickup code did not arrive",
      description: "The rider arrived but my code took long to appear on the screen.",
      status: "RESOLVED",
      priority: "LOW",
      resolution: "Explained code refresh flow; app updated to show the code immediately after assignment.",
      assignedTo: staffIds.SUPPORT,
      resolvedAt: daysAgo(9, 10, 0),
      createdAt: daysAgo(10, 8, 0),
    },
  ]);

  console.log("→ Seeding notifications and audit trail …");
  await db.insert(schema.notifications).values([
    {
      userId: customerIds[0],
      title: "Welcome to BodaGo",
      body: "Your account is ready. Book your first boda and pay with M-Pesa or cash.",
      type: "ACCOUNT",
      href: "/app/book",
      readAt: null,
    },
    {
      userId: customerIds[0],
      title: "Trip completed",
      body: "Your ride to Westlands was completed. Rate your rider to help other passengers.",
      type: "RIDE_COMPLETED",
      href: "/app/rides",
      readAt: null,
    },
    {
      userId: liveRider.userId,
      title: "New ride · KES 220",
      body: "Yaya Centre → Junction Mall. Cash payment.",
      type: "RIDE_REQUEST",
      href: "/rider/requests",
      readAt: null,
    },
    {
      userId: staffIds.SUPER_ADMIN!,
      title: "New rider application",
      body: "Isaac Njoroge (KMFF 890G) submitted documents for approval.",
      type: "ACCOUNT",
      href: "/admin/riders?status=PENDING",
      readAt: null,
    },
    {
      userId: staffIds.FINANCE!,
      title: "Withdrawal request",
      body: "John Mwangi requested KES 1,500 to 0712 000 101.",
      type: "WITHDRAWAL",
      href: "/admin/withdrawals",
      readAt: null,
    },
  ]);

  await db.insert(schema.auditLogs).values([
    {
      actorId: staffIds.SUPER_ADMIN,
      actorRole: "SUPER_ADMIN",
      action: "SETTINGS_UPDATED",
      entityType: "platform_settings",
      entityId: "default",
      description: "Commission set to 15% percentage",
      ipAddress: "127.0.0.1",
      userAgent: "seed",
    },
    {
      actorId: staffIds.ADMIN,
      actorRole: "ADMIN",
      action: "RIDER_APPROVED",
      entityType: "rider_profile",
      entityId: riderIds[0].userId,
      description: "Approved John Mwangi after document verification",
      ipAddress: "127.0.0.1",
      userAgent: "seed",
    },
    {
      actorId: staffIds.FINANCE,
      actorRole: "FINANCE",
      action: "WITHDRAWAL_PAID",
      entityType: "withdrawal",
      entityId: "WD-6G1H8C",
      description: "Paid KES 2,200 to 0712 000 101 (ref QK47HD82LM)",
      ipAddress: "127.0.0.1",
      userAgent: "seed",
    },
  ]);

  const [{ total }] = await db.select({ total: sql<number>`count(*)::int` }).from(schema.bookings);

  console.log("");
  console.log("✓ Seed complete");
  console.log(`  Users:    ${staffSeed.length + riderIds.length + customerIds.length}`);
  console.log(`  Bookings: ${total}`);
  console.log("");
  console.log("  Sign in with:");
  console.log("    Owner     0700111222 / Owner@2025");
  console.log("    Admin     0700111333 / Admin@2025");
  console.log("    Support   0700111444 / Support@2025");
  console.log("    Finance   0700111555 / Finance@2025");
  console.log("    Rider     0712000101 / Rider@2025");
  console.log("    Customer  0722000101 / Customer@2025");
  console.log("");

  await client.end();
}

main().catch(async (error) => {
  console.error("✗ Seed failed:", error);
  await client.end();
  process.exit(1);
});
