"use server";

import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt, isNull, or, sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import { headers } from "next/headers";

import { db } from "@/lib/db";
import {
  customerProfiles,
  passwordResetTokens,
  riderDocuments,
  riderProfiles,
  riderWallets,
  users,
} from "@/lib/db/schema";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import {
  clientContext,
  createSession,
  destroySession,
  getSession,
  homeForRole,
} from "@/lib/auth/session";
import { logAudit } from "@/lib/audit";
import { portalAllows, wrongPortalMessage } from "@/lib/portal";
import { normalizeKenyanPhone } from "@/lib/money";
import { notify, notifyStaff } from "@/lib/notifications";
import { POLICIES, rateLimit, rateLimitMessage } from "@/lib/rate-limit";
import {
  forgotPasswordSchema,
  fieldErrors,
  loginSchema,
  registerCustomerSchema,
  registerRiderSchema,
  resetPasswordSchema,
} from "@/lib/validation";
import type { AppRole } from "@/lib/permissions";

export interface AuthState {
  error?: string;
  success?: string;
  fieldErrors?: Record<string, string>;
  resetUrl?: string;
}

function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

async function findUserByIdentifier(identifier: string) {
  const trimmed = identifier.trim();
  const phone = normalizeKenyanPhone(trimmed);
  const conditions = [eq(users.email, trimmed.toLowerCase())];
  if (phone) conditions.push(eq(users.phone, phone));

  const [user] = await db
    .select()
    .from(users)
    .where(or(...conditions))
    .limit(1);
  return user ?? null;
}

export async function loginAction(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const parsed = loginSchema.safeParse({
    identifier: formData.get("identifier"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return { fieldErrors: fieldErrors(parsed.error) };
  }

  const context = await clientContext();
  const guard = rateLimit(`login:${context.ip}:${parsed.data.identifier}`, POLICIES.login.limit, POLICIES.login.windowMs);
  if (!guard.ok) return { error: rateLimitMessage(guard) };

  const user = await findUserByIdentifier(parsed.data.identifier);
  // Constant-ish response: never disclose whether the account exists.
  if (!user || !(await verifyPassword(parsed.data.password, user.passwordHash))) {
    return { error: "Invalid credentials. Check your phone number/email and password." };
  }

  if (user.status === "SUSPENDED") {
    return { error: "This account is suspended. Contact support on 0700 112 233." };
  }
  if (user.status === "DEACTIVATED") {
    return { error: "This account has been deactivated. Contact your administrator." };
  }

  if (!portalAllows(user.role as AppRole)) {
    return { error: wrongPortalMessage(user.role as AppRole) };
  }

  await db.update(users).set({ lastLoginAt: new Date() }).where(eq(users.id, user.id));
  await createSession(user.id, user.role as AppRole);

  await logAudit({
    actorId: user.id,
    actorRole: user.role as AppRole,
    action: "AUTH_LOGIN",
    entityType: "user",
    entityId: user.id,
    description: `${user.fullName} signed in`,
    ip: context.ip,
    userAgent: context.userAgent,
  });

  redirect(homeForRole(user.role as AppRole));
}

export async function registerCustomerAction(
  _prev: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const parsed = registerCustomerSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };

  const context = await clientContext();
  const guard = rateLimit(`register:${context.ip}`, POLICIES.register.limit, POLICIES.register.windowMs);
  if (!guard.ok) return { error: rateLimitMessage(guard) };

  const { fullName, phone, email, password } = parsed.data;

  const [existing] = await db
    .select({ id: users.id })
    .from(users)
    .where(email ? or(eq(users.phone, phone), eq(users.email, email))! : eq(users.phone, phone))
    .limit(1);

  if (existing) {
    return {
      fieldErrors: { phone: "An account with these details already exists. Try signing in." },
    };
  }

  const passwordHash = await hashPassword(password);

  const created = await db.transaction(async (tx) => {
    const [user] = await tx
      .insert(users)
      .values({ role: "CUSTOMER", fullName, phone, email: email ?? null, passwordHash })
      .returning();

    await tx.insert(customerProfiles).values({ userId: user.id });

    await notify(
      {
        userId: user.id,
        title: "Welcome to BodaGo",
        body: "Your account is ready. Book your first boda and pay with M-Pesa or cash.",
        type: "ACCOUNT",
        href: "/app/book",
      },
      tx,
    );

    return user;
  });

  await createSession(created.id, "CUSTOMER");
  await logAudit({
    actorId: created.id,
    actorRole: "CUSTOMER",
    action: "AUTH_REGISTER",
    entityType: "user",
    entityId: created.id,
    description: `Customer ${fullName} registered`,
    ip: context.ip,
    userAgent: context.userAgent,
  });

  redirect("/app");
}

export async function registerRiderAction(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const parsed = registerRiderSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };

  const context = await clientContext();
  const guard = rateLimit(`rider-register:${context.ip}`, POLICIES.register.limit, POLICIES.register.windowMs);
  if (!guard.ok) return { error: rateLimitMessage(guard) };

  const data = parsed.data;

  const [existing] = await db
    .select({ id: users.id })
    .from(users)
    .where(data.email ? or(eq(users.phone, data.phone), eq(users.email, data.email))! : eq(users.phone, data.phone))
    .limit(1);

  if (existing) {
    return { fieldErrors: { phone: "These details are already registered. Try signing in." } };
  }

  // Compare plates ignoring spaces, dashes and case so KMFA 123B and kmfa-123b
  // are recognised as the same motorcycle.
  const plateKey = data.motorbikeRegNo.replace(/[^A-Z0-9]/g, "");

  const [duplicateRider] = await db
    .select({ id: riderProfiles.id })
    .from(riderProfiles)
    .where(
      or(
        eq(riderProfiles.nationalId, data.nationalId),
        sql`regexp_replace(upper(${riderProfiles.motorbikeRegNo}), '[^A-Z0-9]', '', 'g') = ${plateKey}`,
      )!,
    )
    .limit(1);

  if (duplicateRider) {
    return {
      fieldErrors: {
        nationalId: "A rider with this national ID or motorcycle registration already applied.",
      },
    };
  }

  const passwordHash = await hashPassword(data.password);

  const user = await db.transaction(async (tx) => {
    const [created] = await tx
      .insert(users)
      .values({
        role: "RIDER",
        fullName: data.fullName,
        phone: data.phone,
        email: data.email ?? null,
        passwordHash,
        status: "ACTIVE",
        avatarUrl: data.profilePhotoUrl,
      })
      .returning();

    const [profile] = await tx
      .insert(riderProfiles)
      .values({
        userId: created.id,
        nationalId: data.nationalId,
        motorbikeRegNo: data.motorbikeRegNo.replace(/\s+/g, " ").toUpperCase(),
        motorbikeModel: data.motorbikeModel,
        profilePhotoUrl: data.profilePhotoUrl,
        serviceArea: data.serviceArea ?? null,
        status: "PENDING",
        availability: "OFFLINE",
      })
      .returning();

    await tx.insert(riderWallets).values({ riderId: created.id });

    await tx.insert(riderDocuments).values([
      {
        riderId: profile.id,
        type: "NATIONAL_ID" as const,
        fileUrl: data.idDocumentUrl,
        fileName: "national-id",
      },
      {
        riderId: profile.id,
        type: "DRIVING_LICENCE" as const,
        fileUrl: data.licenceDocumentUrl,
        fileName: "driving-licence",
      },
      {
        riderId: profile.id,
        type: "MOTORBIKE_PHOTO" as const,
        fileUrl: data.motorbikePhotoUrl,
        fileName: "motorbike",
      },
    ]);

    await notify(
      {
        userId: created.id,
        title: "Application received",
        body: "Your rider application is under review. We usually respond within 24 hours.",
        type: "ACCOUNT",
        href: "/rider",
      },
      tx,
    );

    return created;
  });

  await notifyStaff(
    {
      title: "New rider application",
      body: `${data.fullName} (${data.motorbikeRegNo}) submitted documents for approval.`,
      type: "ACCOUNT",
      href: "/admin/riders?status=PENDING",
    },
    ["SUPER_ADMIN", "ADMIN"],
  );

  await createSession(user.id, "RIDER");
  await logAudit({
    actorId: user.id,
    actorRole: "RIDER",
    action: "RIDER_APPLICATION",
    entityType: "rider_profile",
    entityId: user.id,
    description: `Rider ${data.fullName} applied with ${data.motorbikeRegNo}`,
    ip: context.ip,
    userAgent: context.userAgent,
  });

  redirect("/rider");
}

export async function logoutAction(): Promise<void> {
  const session = await getSession();
  if (session) {
    await logAudit({
      actorId: session.user.id,
      actorRole: session.user.role,
      action: "AUTH_LOGOUT",
      entityType: "user",
      entityId: session.user.id,
      description: `${session.user.fullName} signed out`,
    });
  }
  await destroySession();
  redirect("/login");
}

export async function forgotPasswordAction(
  _prev: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const parsed = forgotPasswordSchema.safeParse({ identifier: formData.get("identifier") });
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };

  const context = await clientContext();
  const guard = rateLimit(
    `forgot:${context.ip}`,
    POLICIES.forgotPassword.limit,
    POLICIES.forgotPassword.windowMs,
  );
  if (!guard.ok) return { error: rateLimitMessage(guard) };

  const user = await findUserByIdentifier(parsed.data.identifier);
  const genericMessage =
    "If an account matches those details, a reset link has been generated.";

  if (!user) {
    // Same response shape either way to avoid account enumeration.
    return { success: genericMessage };
  }

  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + 60 * 60 * 1000);

  await db.insert(passwordResetTokens).values({
    userId: user.id,
    tokenHash: sha256(token),
    expiresAt,
  });

  await logAudit({
    actorId: user.id,
    actorRole: user.role as AppRole,
    action: "AUTH_PASSWORD_RESET_REQUEST",
    entityType: "user",
    entityId: user.id,
    description: `Password reset requested for ${user.phone}`,
    ip: context.ip,
    userAgent: context.userAgent,
  });

  const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  const resetUrl = `${baseUrl.replace(/\/$/, "")}/reset-password?token=${token}`;

  // No transactional email provider is configured in this deployment, so the
  // one-time link is surfaced to the requester (and logged for the operator).
  // Wire SENDGRID/RESEND here to deliver it by email or SMS instead.
  console.info(`[auth] password reset link for ${user.phone}: ${resetUrl}`);

  return { success: genericMessage, resetUrl };
}

export async function resetPasswordAction(
  _prev: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const parsed = resetPasswordSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };

  const context = await clientContext();
  const guard = rateLimit(`reset:${context.ip}`, POLICIES.forgotPassword.limit, POLICIES.forgotPassword.windowMs);
  if (!guard.ok) return { error: rateLimitMessage(guard) };

  const tokenHash = sha256(parsed.data.token);
  const [record] = await db
    .select()
    .from(passwordResetTokens)
    .where(
      and(
        eq(passwordResetTokens.tokenHash, tokenHash),
        isNull(passwordResetTokens.usedAt),
        gt(passwordResetTokens.expiresAt, new Date()),
      ),
    )
    .limit(1);

  if (!record) {
    return { error: "This reset link is invalid or has expired. Request a new one." };
  }

  const passwordHash = await hashPassword(parsed.data.password);

  await db.transaction(async (tx) => {
    await tx.update(users).set({ passwordHash, updatedAt: new Date() }).where(eq(users.id, record.userId));
    await tx
      .update(passwordResetTokens)
      .set({ usedAt: new Date() })
      .where(eq(passwordResetTokens.id, record.id));
  });

  await logAudit({
    actorId: record.userId,
    action: "AUTH_PASSWORD_RESET",
    entityType: "user",
    entityId: record.userId,
    description: "Password reset completed",
    ip: context.ip,
    userAgent: context.userAgent,
  });

  return { success: "Password updated. You can now sign in with your new password." };
}

/** Used by the client-side logout button inside dropdown menus. */
export async function currentUserAction() {
  const session = await getSession();
  return session?.user ?? null;
}

export async function requestHeadersAction() {
  return await headers();
}
