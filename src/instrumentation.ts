export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (!process.env.DATABASE_URL) return;

  const g = globalThis as typeof globalThis & { __salonosBackupTimer?: ReturnType<typeof setInterval> };
  if (g.__salonosBackupTimer) return;

  const { runScheduledBackupTick } = await import(
    "@/features/backup/services/backup.service"
  );

  // Check once per minute; only runs once per day per salon at the configured time
  g.__salonosBackupTimer = setInterval(() => {
    void runScheduledBackupTick();
  }, 60_000);

  if (typeof g.__salonosBackupTimer.unref === "function") {
    g.__salonosBackupTimer.unref();
  }

  // Ensure initial settings row & check due backup shortly after boot
  setTimeout(() => {
    void runScheduledBackupTick();
  }, 15_000).unref?.();
}
