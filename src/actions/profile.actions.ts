"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";

import { db } from "@/lib/db";
import { customerProfiles, users } from "@/lib/db/schema";
import { requireSession } from "@/lib/auth/session";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { fieldErrors, changePasswordSchema, profileSchema } from "@/lib/validation";
import { logAudit } from "@/lib/audit";
import { markAllRead } from "@/lib/notifications";
import type { ActionState } from "@/actions/types";

export async function updateProfileAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requireSession();
  const parsed = profileSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };

  try {
    await db.transaction(async (tx) => {
      await tx
        .update(users)
        .set({
          fullName: parsed.data.fullName,
          email: parsed.data.email ?? null,
          updatedAt: new Date(),
        })
        .where(eq(users.id, session.user.id));

      if (session.user.role === "CUSTOMER") {
        await tx
          .update(customerProfiles)
          .set({
            defaultPickup: parsed.data.defaultPickup || null,
            updatedAt: new Date(),
          })
          .where(eq(customerProfiles.userId, session.user.id));
      }
    });

    revalidatePath("/app/profile");
    revalidatePath("/rider/profile");
    return { ok: true, success: "Profile updated." };
  } catch (error) {
    console.error("[profile] update failed", error);
    return { error: "Could not save your profile. Try again." };
  }
}

export async function changePasswordAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requireSession();
  const parsed = changePasswordSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };

  const [row] = await db
    .select({ passwordHash: users.passwordHash })
    .from(users)
    .where(eq(users.id, session.user.id))
    .limit(1);

  if (!row || !(await verifyPassword(parsed.data.currentPassword, row.passwordHash))) {
    return { fieldErrors: { currentPassword: "Your current password is incorrect." } };
  }

  const passwordHash = await hashPassword(parsed.data.newPassword);
  await db
    .update(users)
    .set({ passwordHash, updatedAt: new Date() })
    .where(eq(users.id, session.user.id));

  await logAudit({
    actorId: session.user.id,
    actorRole: session.user.role,
    action: "PASSWORD_CHANGED",
    entityType: "user",
    entityId: session.user.id,
    description: "Password changed from account settings",
  });

  revalidatePath("/app/profile");
  revalidatePath("/rider/profile");
  return { ok: true, success: "Password changed." };
}

export async function markNotificationsReadAction(): Promise<ActionState> {
  const session = await requireSession();
  await markAllRead(session.user.id);
  revalidatePath("/app");
  revalidatePath("/rider");
  revalidatePath("/admin");
  return { ok: true };
}
