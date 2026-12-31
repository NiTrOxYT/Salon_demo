import path from "node:path";

const BACKUP_FILE_RE = /^salonos-backup-\d{4}-\d{2}-\d{2}_\d{6}\.dump$/;

export function getBackupRootDir(): string {
  return path.posix.resolve(process.env.BACKUP_ROOT_DIR?.trim() || "/backups");
}

export function getBackupHostMountDir(): string {
  return process.env.BACKUP_HOST_DIR?.trim() || "Configured via BACKUP_HOST_DIR";
}

export function isBackupFilename(name: string): boolean {
  return BACKUP_FILE_RE.test(name);
}

/**
 * Normalizes and confines backup directory paths to BACKUP_ROOT_DIR
 * (plus any optional comma-separated BACKUP_ALLOWED_ROOTS) so web input
 * cannot escape into arbitrary container directories.
 */
export function validateBackupDir(
  input: string,
  rootDir: string = getBackupRootDir(),
  extraRoots: string[] = [],
): { ok: true; resolved: string } | { ok: false; error: string } {
  const trimmed = (input ?? "").trim();
  if (!trimmed) {
    return { ok: false, error: "Enter a backup folder path." };
  }
  if (trimmed.includes("\0")) {
    return { ok: false, error: "Backup folder path contains invalid characters." };
  }
  if (!path.posix.isAbsolute(trimmed)) {
    return {
      ok: false,
      error: `Use an absolute path inside ${rootDir} (for example ${rootDir} or ${rootDir}/daily).`,
    };
  }

  const resolved = path.posix.resolve(trimmed);
  const allowed = [rootDir, ...extraRoots]
    .map((r) => r.trim())
    .filter(Boolean)
    .map((r) => path.posix.resolve(r));

  const insideAllowed = allowed.some(
    (base) => resolved === base || resolved.startsWith(`${base}/`),
  );

  if (!insideAllowed) {
    return {
      ok: false,
      error: `Folder must be inside a mounted backup root (${allowed.join(", ")}). To use a different host/external folder, set BACKUP_HOST_DIR in docker-compose/.env.`,
    };
  }

  return { ok: true, resolved };
}

export function getLocalDateAndTime(
  date: Date,
  timezone: string,
): { dateKey: string; timeKey: string; timestampTag: string } {
  let tz = timezone || "Asia/Kolkata";
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz });
  } catch {
    tz = "Asia/Kolkata";
  }

  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).formatToParts(date);

  const pick = (type: string) =>
    parts.find((p) => p.type === type)?.value ?? "00";

  const year = pick("year");
  const month = pick("month");
  const day = pick("day");
  const hourRaw = pick("hour");
  const hour = hourRaw === "24" ? "00" : hourRaw;
  const minute = pick("minute");
  const second = pick("second");

  return {
    dateKey: `${year}-${month}-${day}`,
    timeKey: `${hour}:${minute}`,
    timestampTag: `${year}-${month}-${day}_${hour}${minute}${second}`,
  };
}

export function shouldRunDailyBackup(
  input: {
    cron_enabled: boolean;
    schedule_time: string;
    last_run_date: string | null;
    last_status: string | null;
  },
  now: Date,
  timezone: string,
): boolean {
  if (!input.cron_enabled) return false;
  if (input.last_status === "running") return false;
  const { dateKey, timeKey } = getLocalDateAndTime(now, timezone);
  if (input.last_run_date === dateKey) return false;
  return timeKey >= input.schedule_time;
}

export function formatBytes(bytes: number | null | undefined): string {
  if (bytes === null || bytes === undefined || !Number.isFinite(bytes)) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}
