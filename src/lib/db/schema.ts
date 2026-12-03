import { relations, sql } from "drizzle-orm";
import {
  boolean,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
  customType,
} from "drizzle-orm/pg-core";

/* -------------------------------------------------------------------------- */
/*                                 Enumerations                               */
/* -------------------------------------------------------------------------- */

export const userRoleEnum = pgEnum("user_role", [
  "CUSTOMER",
  "RIDER",
  "SUPPORT",
  "FINANCE",
  "ADMIN",
  "SUPER_ADMIN",
]);

export const accountStatusEnum = pgEnum("account_status", [
  "ACTIVE",
  "PENDING",
  "SUSPENDED",
  "DEACTIVATED",
]);

export const riderStatusEnum = pgEnum("rider_status", [
  "PENDING",
  "APPROVED",
  "REJECTED",
  "SUSPENDED",
]);

export const availabilityEnum = pgEnum("availability_status", ["ONLINE", "OFFLINE"]);

export const documentTypeEnum = pgEnum("document_type", [
  "NATIONAL_ID",
  "DRIVING_LICENCE",
  "MOTORBIKE_PHOTO",
  "GOOD_CONDUCT",
]);

export const documentStatusEnum = pgEnum("document_status", [
  "PENDING",
  "VERIFIED",
  "REJECTED",
]);

export const bookingStatusEnum = pgEnum("booking_status", [
  "SEARCHING",
  "RIDER_ASSIGNED",
  "RIDER_ARRIVING",
  "RIDER_ARRIVED",
  "TRIP_STARTED",
  "TRIP_COMPLETED",
  "CANCELLED",
]);

export const rideTypeEnum = pgEnum("ride_type", ["ELECTRIC", "NORMAL"]);

export const paymentMethodEnum = pgEnum("payment_method", ["MPESA", "CASH"]);

export const quoteStatusEnum = pgEnum("quote_status", [
  "PENDING",
  "ACCEPTED",
  "DECLINED",
  "WITHDRAWN",
  "EXPIRED",
]);

export const paymentStatusEnum = pgEnum("payment_status", [
  "PENDING",
  "PROCESSING",
  "PAID",
  "FAILED",
  "REFUNDED",
  "CANCELLED",
]);

export const transactionTypeEnum = pgEnum("transaction_type", [
  "RIDE_PAYMENT",
  "PLATFORM_COMMISSION",
  "RIDER_EARNING",
  "WITHDRAWAL",
  "WITHDRAWAL_REVERSAL",
  "REFUND",
  "ADJUSTMENT",
]);

export const transactionDirectionEnum = pgEnum("transaction_direction", ["CREDIT", "DEBIT"]);

export const withdrawalStatusEnum = pgEnum("withdrawal_status", [
  "PENDING",
  "APPROVED",
  "PAID",
  "REJECTED",
]);

export const complaintStatusEnum = pgEnum("complaint_status", [
  "OPEN",
  "INVESTIGATING",
  "RESOLVED",
  "DISMISSED",
]);

export const commissionTypeEnum = pgEnum("commission_type", ["PERCENTAGE", "FIXED"]);

export const ratingRoleEnum = pgEnum("rating_role", ["CUSTOMER", "RIDER"]);

const bytea = customType<{ data: Buffer; notNull: false; default: false }>({
  dataType() {
    return "bytea";
  },
});

/* -------------------------------------------------------------------------- */
/*                                   Identity                                 */
/* -------------------------------------------------------------------------- */

export const users = pgTable(
  "users",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    role: userRoleEnum("role").notNull(),
    fullName: varchar("full_name", { length: 160 }).notNull(),
    phone: varchar("phone", { length: 20 }).notNull(),
    email: varchar("email", { length: 200 }),
    passwordHash: text("password_hash").notNull(),
    status: accountStatusEnum("status").notNull().default("ACTIVE"),
    avatarUrl: text("avatar_url"),
    lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("users_phone_unique").on(t.phone),
    uniqueIndex("users_email_unique").on(t.email),
    index("users_role_idx").on(t.role),
    index("users_status_idx").on(t.status),
  ],
);

export const customerProfiles = pgTable(
  "customer_profiles",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    defaultPickup: text("default_pickup"),
    notes: text("notes"),
    totalRides: integer("total_rides").notNull().default(0),
    totalSpent: numeric("total_spent", { precision: 12, scale: 2 }).notNull().default("0"),
    ratingAvg: numeric("rating_avg", { precision: 3, scale: 2 }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("customer_profiles_user_unique").on(t.userId)],
);

export const riderProfiles = pgTable(
  "rider_profiles",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    nationalId: varchar("national_id", { length: 24 }).notNull(),
    motorbikeRegNo: varchar("motorbike_reg_no", { length: 24 }).notNull(),
    motorbikeModel: varchar("motorbike_model", { length: 120 }),
    profilePhotoUrl: text("profile_photo_url"),
    serviceArea: varchar("service_area", { length: 120 }),
    status: riderStatusEnum("status").notNull().default("PENDING"),
    availability: availabilityEnum("availability").notNull().default("OFFLINE"),
    ratingAvg: numeric("rating_avg", { precision: 3, scale: 2 }).notNull().default("5.00"),
    ratingCount: integer("rating_count").notNull().default(0),
    completedTrips: integer("completed_trips").notNull().default(0),
    cancelledTrips: integer("cancelled_trips").notNull().default(0),
    lastOnlineAt: timestamp("last_online_at", { withTimezone: true }),
    approvedAt: timestamp("approved_at", { withTimezone: true }),
    approvedBy: uuid("approved_by").references(() => users.id, { onDelete: "set null" }),
    rejectionReason: text("rejection_reason"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("rider_profiles_user_unique").on(t.userId),
    uniqueIndex("rider_profiles_national_id_unique").on(t.nationalId),
    uniqueIndex("rider_profiles_reg_no_unique").on(t.motorbikeRegNo),
    index("rider_profiles_status_idx").on(t.status),
    index("rider_profiles_availability_idx").on(t.status, t.availability),
  ],
);

export const riderDocuments = pgTable(
  "rider_documents",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    riderId: uuid("rider_id")
      .notNull()
      .references(() => riderProfiles.id, { onDelete: "cascade" }),
    type: documentTypeEnum("type").notNull(),
    fileUrl: text("file_url").notNull(),
    fileName: varchar("file_name", { length: 240 }),
    mimeType: varchar("mime_type", { length: 120 }),
    sizeBytes: integer("size_bytes"),
    status: documentStatusEnum("status").notNull().default("PENDING"),
    reviewedBy: uuid("reviewed_by").references(() => users.id, { onDelete: "set null" }),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    reviewNotes: text("review_notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("rider_documents_rider_type_unique").on(t.riderId, t.type),
    index("rider_documents_status_idx").on(t.status),
  ],
);

export const staffProfiles = pgTable(
  "staff_profiles",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    jobTitle: varchar("job_title", { length: 120 }),
    department: varchar("department", { length: 120 }),
    permissions: jsonb("permissions").$type<string[]>().notNull().default(sql`'[]'::jsonb`),
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("staff_profiles_user_unique").on(t.userId)],
);

export const passwordResetTokens = pgTable(
  "password_reset_tokens",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("password_reset_token_unique").on(t.tokenHash),
    index("password_reset_user_idx").on(t.userId),
  ],
);

/* -------------------------------------------------------------------------- */
/*                                  Bookings                                  */
/* -------------------------------------------------------------------------- */

export const bookings = pgTable(
  "bookings",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    bookingCode: varchar("booking_code", { length: 16 }).notNull(),
    customerId: uuid("customer_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    riderId: uuid("rider_id").references(() => users.id, { onDelete: "set null" }),
    rideType: rideTypeEnum("ride_type").notNull().default("ELECTRIC"),
    pickupLocation: text("pickup_location").notNull(),
    destination: text("destination").notNull(),
    instructions: text("instructions"),
    distanceKm: numeric("distance_km", { precision: 6, scale: 2 }),
    estimatedMinutes: integer("estimated_minutes"),
    paymentMethod: paymentMethodEnum("payment_method").notNull().default("MPESA"),
    status: bookingStatusEnum("status").notNull().default("SEARCHING"),
    /// Guide price shown on the request. The rider sets the real price.
    estimatedFare: numeric("estimated_fare", { precision: 12, scale: 2 }).notNull(),
    /// Rider price the customer accepted. This is the contract for the ride.
    agreedFare: numeric("agreed_fare", { precision: 12, scale: 2 }),
    quoteCount: integer("quote_count").notNull().default(0),
    finalFare: numeric("final_fare", { precision: 12, scale: 2 }),
    commissionAmount: numeric("commission_amount", { precision: 12, scale: 2 }),
    riderEarnings: numeric("rider_earnings", { precision: 12, scale: 2 }),
    cancellationFee: numeric("cancellation_fee", { precision: 12, scale: 2 }).notNull().default("0"),
    cancellationReason: text("cancellation_reason"),
    cancelledBy: uuid("cancelled_by").references(() => users.id, { onDelete: "set null" }),
    acceptedAt: timestamp("accepted_at", { withTimezone: true }),
    arrivedAt: timestamp("arrived_at", { withTimezone: true }),
    startedAt: timestamp("started_at", { withTimezone: true }),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
    customerConfirmedAt: timestamp("customer_confirmed_at", { withTimezone: true }),
    otpVerifiedAt: timestamp("otp_verified_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("bookings_code_unique").on(t.bookingCode),
    index("bookings_status_idx").on(t.status),
    index("bookings_customer_idx").on(t.customerId, t.createdAt),
    index("bookings_rider_idx").on(t.riderId, t.createdAt),
    index("bookings_created_idx").on(t.createdAt),
    // A rider can only hold one active ride at a time - enforced by the database.
    uniqueIndex("bookings_one_active_per_rider")
      .on(t.riderId)
      .where(
        sql`${t.riderId} is not null and ${t.status} in ('RIDER_ASSIGNED','RIDER_ARRIVING','RIDER_ARRIVED','TRIP_STARTED')`,
      ),
    // A customer can only have one active ride at a time.
    uniqueIndex("bookings_one_active_per_customer")
      .on(t.customerId)
      .where(
        sql`${t.status} in ('SEARCHING','RIDER_ASSIGNED','RIDER_ARRIVING','RIDER_ARRIVED','TRIP_STARTED')`,
      ),
  ],
);

export const offerStatusEnum = pgEnum("offer_status", [
  "PENDING",
  "ACCEPTED",
  "REJECTED",
  "EXPIRED",
]);

/**
 * Every eligible rider a booking was pushed to, plus their response. This makes
 * "who was offered what" auditable and stops a rejected ride being re-offered to
 * the same rider.
 */
export const bookingQuotes = pgTable(
  "booking_quotes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    bookingId: uuid("booking_id")
      .notNull()
      .references(() => bookings.id, { onDelete: "cascade" }),
    riderId: uuid("rider_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
    note: text("note"),
    status: quoteStatusEnum("status").notNull().default("PENDING"),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    respondedAt: timestamp("responded_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("booking_quotes_booking_rider_unique").on(t.bookingId, t.riderId),
    index("booking_quotes_booking_idx").on(t.bookingId, t.status),
    index("booking_quotes_rider_idx").on(t.riderId, t.status),
  ],
);

export const bookingOffers = pgTable(
  "booking_offers",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    bookingId: uuid("booking_id")
      .notNull()
      .references(() => bookings.id, { onDelete: "cascade" }),
    riderId: uuid("rider_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    status: offerStatusEnum("status").notNull().default("PENDING"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    respondedAt: timestamp("responded_at", { withTimezone: true }),
  },
  (t) => [
    uniqueIndex("booking_offers_booking_rider_unique").on(t.bookingId, t.riderId),
    index("booking_offers_rider_idx").on(t.riderId, t.status),
    index("booking_offers_booking_idx").on(t.bookingId),
  ],
);

export const bookingStatusHistory = pgTable(
  "booking_status_history",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    bookingId: uuid("booking_id")
      .notNull()
      .references(() => bookings.id, { onDelete: "cascade" }),
    status: bookingStatusEnum("status").notNull(),
    note: text("note"),
    actorId: uuid("actor_id").references(() => users.id, { onDelete: "set null" }),
    actorRole: userRoleEnum("actor_role"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("booking_history_booking_idx").on(t.bookingId, t.createdAt)],
);

export const rideOtp = pgTable(
  "ride_otp",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    bookingId: uuid("booking_id")
      .notNull()
      .references(() => bookings.id, { onDelete: "cascade" }),
    codeHash: text("code_hash").notNull(),
    /** AES-GCM ciphertext so only the customer's own session can reveal the code. */
    codeCipher: text("code_cipher").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    attempts: integer("attempts").notNull().default(0),
    verifiedAt: timestamp("verified_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("ride_otp_booking_unique").on(t.bookingId)],
);

/* -------------------------------------------------------------------------- */
/*                                  Payments                                  */
/* -------------------------------------------------------------------------- */

export const payments = pgTable(
  "payments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    bookingId: uuid("booking_id")
      .notNull()
      .references(() => bookings.id, { onDelete: "cascade" }),
    method: paymentMethodEnum("method").notNull(),
    status: paymentStatusEnum("status").notNull().default("PENDING"),
    amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
    phone: varchar("phone", { length: 20 }),
    mpesaReceipt: varchar("mpesa_receipt", { length: 40 }),
    merchantRequestId: varchar("merchant_request_id", { length: 80 }),
    checkoutRequestId: varchar("checkout_request_id", { length: 80 }),
    resultCode: integer("result_code"),
    resultDesc: text("result_desc"),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    refundedAt: timestamp("refunded_at", { withTimezone: true }),
    rawCallback: jsonb("raw_callback"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("payments_booking_idx").on(t.bookingId),
    uniqueIndex("payments_checkout_request_unique").on(t.checkoutRequestId),
    index("payments_status_idx").on(t.status),
    index("payments_receipt_idx").on(t.mpesaReceipt),
  ],
);


/**
 * M-Pesa payments a rider makes to clear unpaid commission.
 * Kept separate from ride payments because there is no booking behind them.
 */
export const commissionPayments = pgTable(
  "commission_payments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    riderId: uuid("rider_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
    phone: varchar("phone", { length: 20 }),
    status: paymentStatusEnum("status").notNull().default("PENDING"),
    merchantRequestId: varchar("merchant_request_id", { length: 80 }),
    checkoutRequestId: varchar("checkout_request_id", { length: 80 }),
    mpesaReceipt: varchar("mpesa_receipt", { length: 40 }),
    resultCode: integer("result_code"),
    resultDesc: text("result_desc"),
    rawCallback: jsonb("raw_callback"),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("commission_payments_checkout_unique").on(t.checkoutRequestId),
    index("commission_payments_rider_idx").on(t.riderId, t.status),
  ],
);

export const transactions = pgTable(
  "transactions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    bookingId: uuid("booking_id").references(() => bookings.id, { onDelete: "set null" }),
    paymentId: uuid("payment_id").references(() => payments.id, { onDelete: "set null" }),
    type: transactionTypeEnum("type").notNull(),
    direction: transactionDirectionEnum("direction").notNull(),
    amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
    balanceAfter: numeric("balance_after", { precision: 12, scale: 2 }),
    description: text("description"),
    reference: varchar("reference", { length: 80 }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("transactions_user_idx").on(t.userId, t.createdAt),
    index("transactions_type_idx").on(t.type),
    index("transactions_booking_idx").on(t.bookingId),
  ],
);

export const riderWallets = pgTable(
  "rider_wallets",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    riderId: uuid("rider_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    availableBalance: numeric("available_balance", { precision: 12, scale: 2 })
      .notNull()
      .default("0"),
    pendingWithdrawal: numeric("pending_withdrawal", { precision: 12, scale: 2 })
      .notNull()
      .default("0"),
    lifetimeEarnings: numeric("lifetime_earnings", { precision: 12, scale: 2 })
      .notNull()
      .default("0"),
    /// Commission the rider still owes for cash rides. Capped by settings.
    outstandingCommission: numeric("outstanding_commission", { precision: 12, scale: 2 })
      .notNull()
      .default("0"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("rider_wallets_rider_unique").on(t.riderId)],
);

export const withdrawals = pgTable(
  "withdrawals",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    reference: varchar("reference", { length: 24 }).notNull(),
    riderId: uuid("rider_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
    method: paymentMethodEnum("method").notNull().default("MPESA"),
    destinationPhone: varchar("destination_phone", { length: 20 }).notNull(),
    status: withdrawalStatusEnum("status").notNull().default("PENDING"),
    requestedAt: timestamp("requested_at", { withTimezone: true }).notNull().defaultNow(),
    processedAt: timestamp("processed_at", { withTimezone: true }),
    processedBy: uuid("processed_by").references(() => users.id, { onDelete: "set null" }),
    rejectionReason: text("rejection_reason"),
    payoutReference: varchar("payout_reference", { length: 80 }),
  },
  (t) => [
    uniqueIndex("withdrawals_reference_unique").on(t.reference),
    index("withdrawals_status_idx").on(t.status, t.requestedAt),
    index("withdrawals_rider_idx").on(t.riderId, t.requestedAt),
  ],
);

/* -------------------------------------------------------------------------- */
/*                          Ratings, complaints, inbox                        */
/* -------------------------------------------------------------------------- */

export const ratings = pgTable(
  "ratings",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    bookingId: uuid("booking_id")
      .notNull()
      .references(() => bookings.id, { onDelete: "cascade" }),
    raterId: uuid("rater_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    rateeId: uuid("ratee_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    raterRole: ratingRoleEnum("rater_role").notNull(),
    stars: integer("stars").notNull(),
    comment: text("comment"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("ratings_booking_rater_unique").on(t.bookingId, t.raterId),
    index("ratings_ratee_idx").on(t.rateeId, t.createdAt),
  ],
);

export const complaints = pgTable(
  "complaints",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    reference: varchar("reference", { length: 16 }).notNull(),
    bookingId: uuid("booking_id").references(() => bookings.id, { onDelete: "set null" }),
    customerId: uuid("customer_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    category: varchar("category", { length: 60 }).notNull(),
    subject: varchar("subject", { length: 180 }).notNull(),
    description: text("description").notNull(),
    status: complaintStatusEnum("status").notNull().default("OPEN"),
    priority: varchar("priority", { length: 20 }).notNull().default("NORMAL"),
    assignedTo: uuid("assigned_to").references(() => users.id, { onDelete: "set null" }),
    resolution: text("resolution"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
  },
  (t) => [
    uniqueIndex("complaints_reference_unique").on(t.reference),
    index("complaints_status_idx").on(t.status, t.createdAt),
    index("complaints_customer_idx").on(t.customerId),
  ],
);

export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: varchar("title", { length: 160 }).notNull(),
    body: text("body").notNull(),
    type: varchar("type", { length: 60 }).notNull().default("SYSTEM"),
    href: text("href"),
    data: jsonb("data").$type<Record<string, unknown>>(),
    readAt: timestamp("read_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("notifications_user_idx").on(t.userId, t.createdAt)],
);

/* -------------------------------------------------------------------------- */
/*                              Configuration & audit                         */
/* -------------------------------------------------------------------------- */

export const platformSettings = pgTable("platform_settings", {
  id: varchar("id", { length: 20 }).primaryKey().default("default"),
  platformName: varchar("platform_name", { length: 120 }).notNull().default("BodaGo"),
  logoUrl: text("logo_url"),
  supportPhone: varchar("support_phone", { length: 20 }).notNull().default("+254700000000"),
  supportEmail: varchar("support_email", { length: 200 }),
  supportWhatsapp: varchar("support_whatsapp", { length: 20 }),
  contactAddress: text("contact_address"),
  currency: varchar("currency", { length: 8 }).notNull().default("KES"),
  baseFare: numeric("base_fare", { precision: 12, scale: 2 }).notNull().default("50"),
  perKmFare: numeric("per_km_fare", { precision: 12, scale: 2 }).notNull().default("30"),
  minimumFare: numeric("minimum_fare", { precision: 12, scale: 2 }).notNull().default("80"),
  commissionType: commissionTypeEnum("commission_type").notNull().default("PERCENTAGE"),
  commissionValue: numeric("commission_value", { precision: 12, scale: 2 })
    .notNull()
    .default("1"),
  /// Unpaid commission a rider may carry before new rides are blocked.
  maxOutstandingCommission: numeric("max_outstanding_commission", { precision: 12, scale: 2 })
    .notNull()
    .default("200"),
  cancellationFee: numeric("cancellation_fee", { precision: 12, scale: 2 })
    .notNull()
    .default("50"),
  cancellationWindowMinutes: integer("cancellation_window_minutes").notNull().default(2),
  paymentMethods: jsonb("payment_methods")
    .$type<{ mpesa: boolean; cash: boolean }>()
    .notNull()
    .default(sql`'{"mpesa":true,"cash":true}'::jsonb`),
  operatingHours: jsonb("operating_hours")
    .$type<{ open: string; close: string; alwaysOpen: boolean }>()
    .notNull()
    .default(sql`'{"open":"05:00","close":"23:00","alwaysOpen":false}'::jsonb`),
  serviceAreas: jsonb("service_areas").$type<string[]>().notNull().default(sql`'[]'::jsonb`),
  notifications: jsonb("notifications")
    .$type<{ customerSms: boolean; riderSms: boolean; emailAlerts: boolean; push: boolean }>()
    .notNull()
    .default(sql`'{"customerSms":true,"riderSms":true,"emailAlerts":true,"push":true}'::jsonb`),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  updatedBy: uuid("updated_by").references(() => users.id, { onDelete: "set null" }),
});

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    actorId: uuid("actor_id").references(() => users.id, { onDelete: "set null" }),
    actorRole: userRoleEnum("actor_role"),
    action: varchar("action", { length: 80 }).notNull(),
    entityType: varchar("entity_type", { length: 60 }).notNull(),
    entityId: varchar("entity_id", { length: 80 }),
    description: text("description").notNull(),
    metadata: jsonb("metadata").$type<Record<string, unknown>>(),
    ipAddress: varchar("ip_address", { length: 64 }),
    userAgent: text("user_agent"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("audit_logs_actor_idx").on(t.actorId, t.createdAt),
    index("audit_logs_entity_idx").on(t.entityType, t.entityId),
    index("audit_logs_created_idx").on(t.createdAt),
  ],
);

export const uploads = pgTable(
  "uploads",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    ownerId: uuid("owner_id").references(() => users.id, { onDelete: "set null" }),
    fileName: varchar("file_name", { length: 240 }).notNull(),
    mimeType: varchar("mime_type", { length: 120 }).notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    purpose: varchar("purpose", { length: 60 }).notNull().default("GENERAL"),
    data: bytea("data").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("uploads_owner_idx").on(t.ownerId)],
);

/* -------------------------------------------------------------------------- */
/*                                  Relations                                 */
/* -------------------------------------------------------------------------- */

export const usersRelations = relations(users, ({ one, many }) => ({
  customerProfile: one(customerProfiles, {
    fields: [users.id],
    references: [customerProfiles.userId],
  }),
  riderProfile: one(riderProfiles, {
    fields: [users.id],
    references: [riderProfiles.userId],
  }),
  staffProfile: one(staffProfiles, { fields: [users.id], references: [staffProfiles.userId] }),
  wallet: one(riderWallets, { fields: [users.id], references: [riderWallets.riderId] }),
  notifications: many(notifications),
}));

export const bookingsRelations = relations(bookings, ({ one, many }) => ({
  customer: one(users, { fields: [bookings.customerId], references: [users.id] }),
  rider: one(users, { fields: [bookings.riderId], references: [users.id] }),
  payments: many(payments),
  history: many(bookingStatusHistory),
}));

export const paymentsRelations = relations(payments, ({ one }) => ({
  booking: one(bookings, { fields: [payments.bookingId], references: [bookings.id] }),
}));

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type Booking = typeof bookings.$inferSelect;
export type RiderProfile = typeof riderProfiles.$inferSelect;
export type Payment = typeof payments.$inferSelect;
export type Withdrawal = typeof withdrawals.$inferSelect;
export type PlatformSettings = typeof platformSettings.$inferSelect;
