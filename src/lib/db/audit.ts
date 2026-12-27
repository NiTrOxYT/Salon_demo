import { query } from "@/lib/db/pool";

export interface AuditLogInput {
  salonId: string;
  actorUserId: string;
  action: string;
  entityType: string;
  entityId?: string | null;
  beforeState?: Record<string, unknown> | null;
  afterState?: Record<string, unknown> | null;
}

/**
 * Records an immutable audit trail entry for sensitive mutations.
 * Failures are logged rather than breaking the primary user action.
 */
export async function recordAuditLog(input: AuditLogInput): Promise<void> {
  try {
    await query(
      `INSERT INTO public.audit_logs (
        salon_id, actor_user_id, action, entity_type, entity_id, before_state, after_state
      ) VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7::jsonb)`,
      [
        input.salonId,
        input.actorUserId,
        input.action,
        input.entityType,
        input.entityId ?? null,
        input.beforeState ? JSON.stringify(input.beforeState) : null,
        input.afterState ? JSON.stringify(input.afterState) : null,
      ],
    );
  } catch (err) {
    console.error("[audit_logs] Failed to record audit entry:", err);
  }
}
