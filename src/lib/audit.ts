import "server-only";

import { db, type Database } from "@/lib/db";
import { auditLogs } from "@/lib/db/schema";
import { clientContext } from "@/lib/auth/session";
import type { AppRole } from "@/lib/permissions";

export interface AuditInput {
  actorId?: string | null;
  actorRole?: AppRole | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  description: string;
  metadata?: Record<string, unknown>;
  ip?: string;
  userAgent?: string;
}

/**
 * Append-only audit trail for privileged and financial operations.
 * Never throws - an audit failure must not roll back a completed business action,
 * but it is written inside the same transaction whenever a `tx` is supplied.
 */
export async function logAudit(
  input: AuditInput,
  tx?: { insert: typeof db.insert },
): Promise<void> {
  try {
    const context = input.ip ? null : await clientContext();
    await (tx ?? db).insert(auditLogs).values({
      actorId: input.actorId ?? null,
      actorRole: input.actorRole ?? null,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId ?? null,
      description: input.description,
      metadata: input.metadata ?? null,
      ipAddress: input.ip ?? context?.ip ?? null,
      userAgent: input.userAgent ?? context?.userAgent ?? null,
    });
  } catch (error) {
    console.error("[audit] failed to write audit log", error);
  }
}
