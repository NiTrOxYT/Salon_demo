"use server";

import { revalidatePath } from "next/cache";
import { requirePermission } from "@/lib/auth/session";
import { recordAuditLog } from "@/lib/db/audit";
import { query } from "@/lib/db/pool";
import type { ActionResult } from "@/types/common.types";
import {
  getOrCreateBackupSettings,
  probeBackupFolder,
  runFullBackup,
} from "../services/backup.service";

const TIME_RE = /^([01][0-9]|2[0-3]):[0-5][0-9]$/;

export async function saveBackupSettingsAction(input: {
  cron_enabled: boolean;
  schedule_time: string;
  target_dir: string;
}): Promise<ActionResult<{ target_dir: string }>> {
  const session = await requirePermission("settings:manage");

  const scheduleTime = input.schedule_time.trim();
  if (!TIME_RE.test(scheduleTime)) {
    return { success: false, error: "Choose a valid 24-hour time (HH:MM)." };
  }

  const probe = await probeBackupFolder(input.target_dir);
  if (!probe.ok) {
    return { success: false, error: probe.error };
  }

  await getOrCreateBackupSettings(session.salonId);
  await query(
    `UPDATE public.backup_settings
     SET cron_enabled = $2,
         schedule_time = $3,
         target_dir = $4,
         updated_at = now()
     WHERE salon_id = $1`,
    [session.salonId, Boolean(input.cron_enabled), scheduleTime, probe.resolved],
  );

  await recordAuditLog({
    salonId: session.salonId,
    actorUserId: session.userId,
    action: "backup.settings_updated",
    entityType: "backup_settings",
    entityId: session.salonId,
    afterState: {
      cron_enabled: Boolean(input.cron_enabled),
      schedule_time: scheduleTime,
      target_dir: probe.resolved,
    },
  });

  revalidatePath("/backup");
  return { success: true, data: { target_dir: probe.resolved } };
}

export async function toggleBackupCronAction(
  enabled: boolean,
): Promise<ActionResult<{ cron_enabled: boolean }>> {
  const session = await requirePermission("settings:manage");

  await getOrCreateBackupSettings(session.salonId);
  await query(
    `UPDATE public.backup_settings
     SET cron_enabled = $2, updated_at = now()
     WHERE salon_id = $1`,
    [session.salonId, Boolean(enabled)],
  );

  await recordAuditLog({
    salonId: session.salonId,
    actorUserId: session.userId,
    action: enabled ? "backup.cron_enabled" : "backup.cron_disabled",
    entityType: "backup_settings",
    entityId: session.salonId,
    afterState: { cron_enabled: Boolean(enabled) },
  });

  revalidatePath("/backup");
  return { success: true, data: { cron_enabled: Boolean(enabled) } };
}

export async function verifyBackupFolderAction(
  targetDir: string,
): Promise<ActionResult<{ resolved: string }>> {
  await requirePermission("settings:manage");
  const probe = await probeBackupFolder(targetDir);
  if (!probe.ok) {
    return { success: false, error: probe.error };
  }
  return { success: true, data: { resolved: probe.resolved } };
}

export async function runBackupNowAction(): Promise<
  ActionResult<{ filename: string; sizeBytes: number; deletedPrevious: number }>
> {
  const session = await requirePermission("settings:manage");
  const result = await runFullBackup(session.salonId, "manual");

  if (!result.ok) {
    await recordAuditLog({
      salonId: session.salonId,
      actorUserId: session.userId,
      action: "backup.failed",
      entityType: "backup_settings",
      entityId: session.salonId,
      afterState: { error: result.error },
    });
    return { success: false, error: result.error };
  }

  await recordAuditLog({
    salonId: session.salonId,
    actorUserId: session.userId,
    action: "backup.completed",
    entityType: "backup_settings",
    entityId: session.salonId,
    afterState: {
      filename: result.filename,
      size_bytes: result.sizeBytes,
      deleted_previous: result.deletedPrevious,
    },
  });

  revalidatePath("/backup");
  return {
    success: true,
    data: {
      filename: result.filename,
      sizeBytes: result.sizeBytes,
      deletedPrevious: result.deletedPrevious,
    },
  };
}
