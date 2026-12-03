import { z } from "zod";
import { normalizeKenyanPhone } from "@/lib/money";

export const phoneSchema = z
  .string()
  .trim()
  .min(9, "Enter a valid Kenyan phone number")
  .transform((value, ctx) => {
    const normalized = normalizeKenyanPhone(value);
    if (!normalized) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Use a Kenyan number such as 0712 345 678 or +254712345678",
      });
      return z.NEVER;
    }
    return normalized;
  });

export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(72, "Password is too long")
  .regex(/[A-Za-z]/, "Include at least one letter")
  .regex(/\d/, "Include at least one number");

export const fullNameSchema = z
  .string()
  .trim()
  .min(3, "Enter your full name")
  .max(120, "Name is too long")
  .regex(/^[a-zA-Z'\-.\s]+$/, "Use letters only");

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email("Enter a valid email address")
  .max(200);

export const optionalEmail = z
  .union([z.literal(""), emailSchema])
  .optional()
  .transform((v) => (v === "" ? undefined : v));

/* ------------------------------- Auth forms ------------------------------- */

export const loginSchema = z.object({
  identifier: z.string().trim().min(3, "Enter your phone number or email"),
  password: z.string().min(1, "Enter your password"),
});

export const registerCustomerSchema = z
  .object({
    fullName: fullNameSchema,
    phone: phoneSchema,
    email: optionalEmail,
    password: passwordSchema,
    confirmPassword: z.string(),
    terms: z.union([z.literal("on"), z.literal("true"), z.boolean()]).optional(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match",
  })
  .refine((data) => Boolean(data.terms), {
    path: ["terms"],
    message: "Accept the terms to continue",
  });

export const registerRiderSchema = z
  .object({
    fullName: fullNameSchema,
    phone: phoneSchema,
    email: optionalEmail,
    password: passwordSchema,
    confirmPassword: z.string(),
    nationalId: z
      .string()
      .trim()
      .regex(/^\d{7,10}$/, "National ID must be 7-10 digits"),
    motorbikeRegNo: z
      .string()
      .trim()
      .min(3, "Enter the motorcycle registration number")
      .max(20, "Registration number is too long")
      // Riders type plates by hand, so any layout is accepted: KMFA 123B,
      // KMFA123B, KDA 123 A, GKB-123X, KM 1234. We only normalise the text.
      .transform((value) => value.toUpperCase().replace(/[^A-Z0-9 /-]/g, "").replace(/\s+/g, " ").trim())
      .refine((value) => (value.match(/[A-Z0-9]/g) ?? []).length >= 3, {
        message: "Enter at least 3 letters or digits",
      }),
    motorbikeModel: z.string().trim().min(2, "Enter the motorcycle model").max(120),
    serviceArea: z.string().trim().max(120).optional(),
    profilePhotoUrl: z.string().trim().min(1, "Upload a profile photo"),
    idDocumentUrl: z.string().trim().min(1, "Upload your national ID"),
    licenceDocumentUrl: z.string().trim().min(1, "Upload your driving licence"),
    motorbikePhotoUrl: z.string().trim().min(1, "Upload a photo of the motorcycle"),
    terms: z.union([z.literal("on"), z.literal("true"), z.boolean()]).optional(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match",
  })
  .refine((data) => Boolean(data.terms), {
    path: ["terms"],
    message: "Accept the terms to continue",
  });

export const forgotPasswordSchema = z.object({
  identifier: z.string().trim().min(3, "Enter your phone number or email"),
});

export const resetPasswordSchema = z
  .object({
    token: z.string().min(10, "Reset link is invalid"),
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match",
  });

export const profileSchema = z.object({
  fullName: fullNameSchema,
  email: optionalEmail,
  defaultPickup: z.string().trim().max(200).optional(),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password"),
    newPassword: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match",
  });

/* -------------------------------- Bookings -------------------------------- */

export const rideTypes = ["ECONOMY", "COMFORT", "XL", "DELIVERY"] as const;

export const createBookingSchema = z.object({
  pickupLocation: z
    .string()
    .trim()
    .min(4, "Describe the pickup point")
    .max(200, "Keep the pickup description under 200 characters"),
  destination: z
    .string()
    .trim()
    .min(4, "Describe your destination")
    .max(200, "Keep the destination under 200 characters"),
  instructions: z.string().trim().max(500, "Instructions are too long").optional(),
  rideType: z.enum(rideTypes).default("ECONOMY"),
  paymentMethod: z.enum(["MPESA", "CASH"]).default("MPESA"),
  distanceKm: z
    .union([z.literal(""), z.coerce.number().min(0.5, "Distance must be at least 0.5 km").max(200)])
    .optional(),
  mpesaPhone: phoneSchema.optional(),
});

export const cancelBookingSchema = z.object({
  bookingId: z.string().uuid(),
  reason: z.string().trim().min(4, "Tell us why you are cancelling").max(300),
});

export const rateRideSchema = z.object({
  bookingId: z.string().uuid(),
  stars: z.coerce.number().int().min(1).max(5),
  comment: z.string().trim().max(400).optional(),
});

export const complaintSchema = z.object({
  bookingId: z.string().uuid().optional().or(z.literal("")),
  category: z.enum(["RIDE_QUALITY", "PAYMENT", "SAFETY", "RIDER_CONDUCT", "APP_ISSUE", "OTHER"]),
  subject: z.string().trim().min(5, "Add a short subject").max(160),
  description: z.string().trim().min(15, "Describe what happened (min 15 characters)").max(2000),
});

/* --------------------------------- Rider ---------------------------------- */

export const riderAvailabilitySchema = z.object({
  availability: z.enum(["ONLINE", "OFFLINE"]),
});

export const riderRideActionSchema = z.object({
  bookingId: z.string().uuid(),
});

export const riderOtpSchema = z.object({
  bookingId: z.string().uuid(),
  code: z.string().trim().regex(/^\d{4}$/, "Enter the 4-digit pickup code"),
});

export const riderCancelSchema = z.object({
  bookingId: z.string().uuid(),
  reason: z.enum([
    "CUSTOMER_NOT_REACHABLE",
    "CUSTOMER_NO_SHOW",
    "MOTORCYCLE_BREAKDOWN",
    "UNSAFE_LOCATION",
    "WRONG_ADDRESS",
    "OTHER",
  ]),
  note: z.string().trim().max(300).optional(),
});

export const riderCompleteSchema = z.object({
  bookingId: z.string().uuid(),
  finalFare: z.union([
    z.literal(""),
    z.coerce.number().min(0, "Fare cannot be negative").max(100000),
  ]),
});

export const withdrawalRequestSchema = z.object({
  amount: z.coerce
    .number({ invalid_type_error: "Enter an amount" })
    .min(100, "Minimum withdrawal is KES 100")
    .max(500000, "Maximum withdrawal is KES 500,000"),
  destinationPhone: phoneSchema,
});

export const riderProfileSchema = z.object({
  fullName: fullNameSchema,
  email: optionalEmail,
  motorbikeModel: z.string().trim().max(120).optional(),
  serviceArea: z.string().trim().max(120).optional(),
  profilePhotoUrl: z.string().trim().optional(),
});

/* --------------------------------- Admin ---------------------------------- */

export const approveRiderSchema = z.object({
  riderId: z.string().uuid(),
  decision: z.enum(["APPROVED", "REJECTED"]),
  reason: z.string().trim().max(300).optional(),
});

export const suspendUserSchema = z.object({
  userId: z.string().uuid(),
  reason: z.string().trim().min(4, "Provide a reason").max(300),
});

export const documentReviewSchema = z.object({
  documentId: z.string().uuid(),
  decision: z.enum(["VERIFIED", "REJECTED"]),
  notes: z.string().trim().max(300).optional(),
});

export const assignRiderSchema = z.object({
  bookingId: z.string().uuid(),
  riderId: z.string().uuid(),
});

export const adminCancelBookingSchema = z.object({
  bookingId: z.string().uuid(),
  reason: z.string().trim().min(4, "Provide a reason").max(300),
  refund: z.union([z.literal("on"), z.literal("true"), z.boolean()]).optional(),
});

export const withdrawalDecisionSchema = z.object({
  withdrawalId: z.string().uuid(),
  decision: z.enum(["APPROVED", "REJECTED", "PAID"]),
  reference: z.string().trim().max(80).optional(),
  reason: z.string().trim().max(300).optional(),
});

export const createStaffSchema = z.object({
  fullName: fullNameSchema,
  phone: phoneSchema,
  email: optionalEmail,
  password: passwordSchema,
  role: z.enum(["SUPER_ADMIN", "ADMIN", "SUPPORT", "FINANCE"]),
  jobTitle: z.string().trim().max(120).optional(),
  department: z.string().trim().max(120).optional(),
  permissions: z.array(z.string()).default([]),
});

export const updateStaffSchema = z.object({
  userId: z.string().uuid(),
  role: z.enum(["SUPER_ADMIN", "ADMIN", "SUPPORT", "FINANCE"]),
  jobTitle: z.string().trim().max(120).optional(),
  department: z.string().trim().max(120).optional(),
  permissions: z.array(z.string()).default([]),
});

export const platformSettingsSchema = z.object({
  platformName: z.string().trim().min(2, "Platform name is required").max(80),
  logoUrl: z.string().trim().optional(),
  supportPhone: phoneSchema,
  supportEmail: optionalEmail,
  supportWhatsapp: z.string().trim().max(20).optional(),
  contactAddress: z.string().trim().max(240).optional(),
  baseFare: z.coerce.number().min(0).max(10000),
  perKmFare: z.coerce.number().min(0).max(10000),
  minimumFare: z.coerce.number().min(0).max(10000),
  commissionType: z.enum(["PERCENTAGE", "FIXED"]),
  commissionValue: z.coerce.number().min(0).max(10000),
  maxOutstandingCommission: z.coerce.number().min(0).max(10000).optional(),
  cancellationFee: z.coerce.number().min(0).max(10000),
  cancellationWindowMinutes: z.coerce.number().int().min(0).max(60),
  mpesaEnabled: z.union([z.literal("on"), z.boolean()]).optional(),
  cashEnabled: z.union([z.literal("on"), z.boolean()]).optional(),
  openTime: z.string().regex(/^\d{2}:\d{2}$/),
  closeTime: z.string().regex(/^\d{2}:\d{2}$/),
  alwaysOpen: z.union([z.literal("on"), z.boolean()]).optional(),
  serviceAreas: z.string().trim().max(1000).optional(),
  notifyCustomerSms: z.union([z.literal("on"), z.boolean()]).optional(),
  notifyRiderSms: z.union([z.literal("on"), z.boolean()]).optional(),
  notifyEmail: z.union([z.literal("on"), z.boolean()]).optional(),
  notifyPush: z.union([z.literal("on"), z.boolean()]).optional(),
});

export const complaintUpdateSchema = z.object({
  complaintId: z.string().uuid(),
  status: z.enum(["OPEN", "INVESTIGATING", "RESOLVED", "DISMISSED"]),
  resolution: z.string().trim().max(1000).optional(),
  priority: z.enum(["LOW", "NORMAL", "HIGH", "URGENT"]).optional(),
});

export function fieldErrors(error: z.ZodError): Record<string, string> {
  const map: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "form";
    if (!map[key]) map[key] = issue.message;
  }
  return map;
}

export const quoteSchema = z.object({
  bookingId: z.string().uuid(),
  amount: z.coerce.number().min(20, "Minimum price is 20 KES").max(100000, "Maximum price is 100,000 KES"),
  note: z.string().trim().max(120).optional().or(z.literal("")),
});
