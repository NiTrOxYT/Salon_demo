import { execFile } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { query } from "@/lib/db/pool";
import type {
  BackupFileInfo,
  BackupPageData,
  BackupSettings,
} from "../types/backup.types";
import {
  getBackupHostMountDir,
  getBackupRootDir,
  getLocalDateAndTime,
  isBackupFilename,
  shouldRunDailyBackup,
  validateBackupDir,
} from "../utils/backup-helpers";

const execFileAsync = promisify(execFile);

const runningSalons = new Set<string>();

function getExtraAllowedRoots(): string[] {
  return (process.env.BACKUP_ALLOWED_ROOTS ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

function mapSettingsRow(row: {
  salon_id: string;
  cron_enabled: boolean;
  schedule_time: string;
  target_dir: string;
  last_run_at: Date | string | null;
  last_run_date: string | null;
  last_status: "running" | "success" | "failed" | null;
  last_error: string | null;
  last_filename: string | null;
  last_file_size_bytes: string | number | null;
  last_file_path: string | null;
  deleted_previous_count: number | null;
  updated_at: Date | string;
}): BackupSettings {
  return {
    salon_id: row.salon_id,
    cron_enabled: Boolean(row.cron_enabled),
    schedule_time: row.schedule_time,
    target_dir: row.target_dir,
    last_run_at: row.last_run_at ? new Date(row.last_run_at).toISOString() : null,
    last_run_date: row.last_run_date,
    last_status: row.last_status,
    last_error: row.last_error,
    last_filename: row.last_filename,
    last_file_size_bytes:
      row.last_file_size_bytes !== null && row.last_file_size_bytes !== undefined
        ? Number(row.last_file_size_bytes)
        : null,
    last_file_path: row.last_file_path,
    deleted_previous_count: Number(row.deleted_previous_count ?? 0),
    updated_at: new Date(row.updated_at).toISOString(),
  };
}

export async function getOrCreateBackupSettings(
  salonId: string,
): Promise<BackupSettings> {
  const defaultDir = getBackupRootDir();
  const res = await query<{
    salon_id: string;
    cron_enabled: boolean;
    schedule_time: string;
    target_dir: string;
    last_run_at: Date | string | null;
    last_run_date: string | null;
    last_status: "running" | "success" | "failed" | null;
    last_error: string | null;
    last_filename: string | null;
    last_file_size_bytes: string | number | null;
    last_file_path: string | null;
    deleted_previous_count: number | null;
    updated_at: Date | string;
  }>(
    `INSERT INTO public.backup_settings (salon_id, target_dir)
     VALUES ($1, $2)
     ON CONFLICT (salon_id) DO UPDATE SET salon_id = public.backup_settings.salon_id
     RETURNING *`,
    [salonId, defaultDir],
  );
  return mapSettingsRow(res.rows[0]!);
}

export async function probeBackupFolder(
  inputDir: string,
): Promise<{ ok: true; resolved: string } | { ok: false; error: string }> {
  const validated = validateBackupDir(
    inputDir,
    getBackupRootDir(),
    getExtraAllowedRoots(),
  );
  if (!validated.ok) return validated;

  try {
    await fs.mkdir(validated.resolved, { recursive: true });
    const probeFile = path.posix.join(
      validated.resolved,
      `.salonos-write-check-${Date.now()}`,
    );
    await fs.writeFile(probeFile, "ok", "utf8");
    await fs.unlink(probeFile);
    return { ok: true, resolved: validated.resolved };
  } catch (err) {
    const code = (err as { code?: string })?.code;
    if (code === "EACCES" || code === "EPERM") {
      return {
        ok: false,
        error: `No write permission on ${validated.resolved}. Grant write access to UID 1001 (nextjs) on the mounted host folder.`,
      };
    }
    return {
      ok: false,
      error: `Folder ${validated.resolved} is not accessible from the container.`,
    };
  }
}

export async function listBackupFiles(dir: string): Promise<BackupFileInfo[]> {
  try {
    const entries = await fs.readdir(dir);
    const files: BackupFileInfo[] = [];
    for (const name of entries) {
      if (!isBackupFilename(name)) continue;
      const fullPath = path.posix.join(dir, name);
      try {
        const st = await fs.stat(fullPath);
        if (st.isFile()) {
          files.push({
            filename: name,
            sizeBytes: st.size,
            modifiedAt: st.mtime.toISOString(),
          });
        }
      } catch {
        // Ignore transient file disappeared during scan
      }
    }
    files.sort((a, b) => b.modifiedAt.localeCompare(a.modifiedAt));
    return files;
  } catch {
    return [];
  }
}

export async function getBackupPageData(
  salonId: string,
  timezone: string,
): Promise<BackupPageData> {
  const settings = await getOrCreateBackupSettings(salonId);
  const probe = await probeBackupFolder(settings.target_dir);
  const files = probe.ok ? await listBackupFiles(probe.resolved) : [];

  return {
    settings,
    files,
    hostMountDir: getBackupHostMountDir(),
    rootMountDir: getBackupRootDir(),
    folderWritable: probe.ok,
    folderError: probe.ok ? null : probe.error,
    timezone,
  };
}

async function pruneOldBackups(dir: string, keepFilename: string): Promise<number> {
  let deleted = 0;
  const entries = await fs.readdir(dir);
  for (const name of entries) {
    if (!isBackupFilename(name) || name === keepFilename) continue;
    try {
      await fs.unlink(path.posix.join(dir, name));
      deleted++;
    } catch {
      // Ignore already-deleted files
    }
  }
  return deleted;
}

function sanitizeBackupError(err: unknown): string {
  const msg = err instanceof Error ? err.message : "Backup command failed.";
  // Strip any accidental credentialed URLs
  return msg
    .replace(/postgres(?:ql)?:\/\/[^\s'"]+/gi, "postgresql://[redacted]")
    .slice(0, 300);
}

export async function runFullBackup(
  salonId: string,
  trigger: "manual" | "cron",
): Promise<
  | {
      ok: true;
      filename: string;
      sizeBytes: number;
      deletedPrevious: number;
      filePath: string;
    }
  | { ok: false; error: string }
> {
  if (runningSalons.has(salonId)) {
    return { ok: false, error: "A backup is already running." };
  }

  const databaseUrl = process.env.DATABASE_URL?.trim();
  if (!databaseUrl) {
    return { ok: false, error: "DATABASE_URL is not configured." };
  }

  runningSalons.add(salonId);
  let tmpPath = "";

  try {
    const settings = await getOrCreateBackupSettings(salonId);
    const salonRes = await query<{ timezone: string }>(
      `SELECT timezone FROM public.salons WHERE id = $1 LIMIT 1`,
      [salonId],
    );
    const timezone = salonRes.rows[0]?.timezone ?? "Asia/Kolkata";

    const probe = await probeBackupFolder(settings.target_dir);
    if (!probe.ok) {
      await query(
        `UPDATE public.backup_settings
         SET last_status = 'failed', last_error = $2, updated_at = now()
         WHERE salon_id = $1`,
        [salonId, probe.error],
      );
      return { ok: false, error: probe.error };
    }

    const now = new Date();
    const { dateKey, timestampTag } = getLocalDateAndTime(now, timezone);
    const filename = `salonos-backup-${timestampTag}.dump`;
    const finalPath = path.posix.join(probe.resolved, filename);
    tmpPath = `${finalPath}.tmp`;

    await query(
      `UPDATE public.backup_settings
       SET last_status = 'running', last_error = NULL, updated_at = now()
       WHERE salon_id = $1`,
      [salonId],
    );

    // Run pg_dump without a shell (zero command injection risk)
    await execFileAsync(
      "pg_dump",
      [
        `--dbname=${databaseUrl}`,
        "--format=custom",
        "--no-owner",
        "--no-privileges",
        `--file=${tmpPath}`,
      ],
      { timeout: 120_000, maxBuffer: 4 * 1024 * 1024 },
    );

    const st = await fs.stat(tmpPath);
    if (!st.isFile() || st.size === 0) {
      throw new Error("Generated backup file was empty.");
    }

    await fs.rename(tmpPath, finalPath);
    tmpPath = "";

    // Enforce single-latest retention ONLY after the new backup is verified on disk
    const deletedPrevious = await pruneOldBackups(probe.resolved, filename);

    await query(
      `UPDATE public.backup_settings
       SET last_run_at = now(),
           last_run_date = $2,
           last_status = 'success',
           last_error = NULL,
           last_filename = $3,
           last_file_size_bytes = $4,
           last_file_path = $5,
           deleted_previous_count = $6,
           updated_at = now()
       WHERE salon_id = $1`,
      [salonId, dateKey, filename, st.size, finalPath, deletedPrevious],
    );

    console.info(
      `[backup] ${trigger} backup succeeded for ${salonId}: ${filename} (${st.size} bytes, pruned ${deletedPrevious})`,
    );

    return {
      ok: true,
      filename,
      sizeBytes: st.size,
      deletedPrevious,
      filePath: finalPath,
    };
  } catch (err) {
    if (tmpPath) {
      await fs.unlink(tmpPath).catch(() => undefined);
    }
    const safeError = sanitizeBackupError(err);
    await query(
      `UPDATE public.backup_settings
       SET last_status = 'failed', last_error = $2, updated_at = now()
       WHERE salon_id = $1`,
      [salonId, safeError],
    ).catch(() => undefined);
    console.error(`[backup] ${trigger} backup failed for ${salonId}:`, safeError);
    return { ok: false, error: safeError };
  } finally {
    runningSalons.delete(salonId);
  }
}

export async function resolveLatestBackupForDownload(
  salonId: string,
): Promise<{ fullPath: string; filename: string; sizeBytes: number } | null> {
  const settings = await getOrCreateBackupSettings(salonId);
  const validated = validateBackupDir(
    settings.target_dir,
    getBackupRootDir(),
    getExtraAllowedRoots(),
  );
  if (!validated.ok) return null;

  const files = await listBackupFiles(validated.resolved);
  const latest = files[0];
  if (!latest) return null;

  return {
    fullPath: path.posix.join(validated.resolved, latest.filename),
    filename: latest.filename,
    sizeBytes: latest.sizeBytes,
  };
}

export async function runScheduledBackupTick(): Promise<void> {
  if (!process.env.DATABASE_URL) return;
  try {
    const res = await query<{
      salon_id: string;
      cron_enabled: boolean;
      schedule_time: string;
      last_run_date: string | null;
      last_status: string | null;
      timezone: string;
    }>(
      `SELECT bs.salon_id, bs.cron_enabled, bs.schedule_time,
              bs.last_run_date, bs.last_status,
              COALESCE(s.timezone, 'Asia/Kolkata') AS timezone
       FROM public.backup_settings bs
       JOIN public.salons s ON s.id = bs.salon_id
       WHERE bs.cron_enabled = true`,
    );

    const now = new Date();
    for (const row of res.rows) {
      if (shouldRunDailyBackup(row, now, row.timezone)) {
        await runFullBackup(row.salon_id, "cron");
      }
    }
  } catch (err) {
    console.error("[backup] Scheduler tick error:", err instanceof Error ? err.message : err);
  }
}
