"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Clock,
  DatabaseBackup,
  Download,
  FolderOpen,
  HardDriveDownload,
  Loader2,
  Play,
  Trash2,
  TriangleAlert,
} from "lucide-react";
import {
  runBackupNowAction,
  saveBackupSettingsAction,
  toggleBackupCronAction,
  verifyBackupFolderAction,
} from "../actions/backup.actions";
import type { BackupPageData } from "../types/backup.types";
import { formatBytes } from "../utils/backup-helpers";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";

interface BackupClientProps {
  data: BackupPageData;
}

function formatDateTime(iso: string | null, timezone: string): string {
  if (!iso) return "Never";
  try {
    return new Intl.DateTimeFormat("en-IN", {
      timeZone: timezone,
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function BackupClient({ data }: BackupClientProps) {
  const router = useRouter();
  const [cronEnabled, setCronEnabled] = useState(data.settings.cron_enabled);
  const [scheduleTime, setScheduleTime] = useState(data.settings.schedule_time);
  const [targetDir, setTargetDir] = useState(data.settings.target_dir);

  const [togglingCron, setTogglingCron] = useState(false);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [running, setRunning] = useState(false);
  const [savingExternal, setSavingExternal] = useState(false);

  const [feedback, setFeedback] = useState<{
    tone: "success" | "error";
    text: string;
  } | null>(null);

  const latestFile = data.files[0] ?? null;
  const s = data.settings;

  const statusLabel =
    s.last_status === "success"
      ? "Healthy"
      : s.last_status === "running"
        ? "Running"
        : s.last_status === "failed"
          ? "Failed"
          : "Not run yet";

  async function handleToggleCron() {
    const next = !cronEnabled;
    setFeedback(null);
    setTogglingCron(true);
    try {
      const res = await toggleBackupCronAction(next);
      if (!res.success) {
        setFeedback({ tone: "error", text: res.error ?? "Could not update schedule." });
        return;
      }
      setCronEnabled(next);
      setFeedback({
        tone: "success",
        text: next
          ? `Daily automatic backup turned on (${scheduleTime} ${data.timezone}).`
          : "Daily automatic backup turned off.",
      });
      router.refresh();
    } finally {
      setTogglingCron(false);
    }
  }

  async function handleTestFolder() {
    setFeedback(null);
    setTesting(true);
    try {
      const res = await verifyBackupFolderAction(targetDir);
      if (!res.success || !res.data) {
        setFeedback({ tone: "error", text: res.error ?? "Folder check failed." });
        return;
      }
      setTargetDir(res.data.resolved);
      setFeedback({
        tone: "success",
        text: `Folder is writable and ready: ${res.data.resolved}`,
      });
    } finally {
      setTesting(false);
    }
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    setSaving(true);
    try {
      const res = await saveBackupSettingsAction({
        cron_enabled: cronEnabled,
        schedule_time: scheduleTime,
        target_dir: targetDir,
      });
      if (!res.success || !res.data) {
        setFeedback({ tone: "error", text: res.error ?? "Could not save backup settings." });
        return;
      }
      setTargetDir(res.data.target_dir);
      setFeedback({
        tone: "success",
        text: "Backup schedule and folder settings saved.",
      });
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function handleRunNow() {
    setFeedback(null);
    setRunning(true);
    try {
      const res = await runBackupNowAction();
      if (!res.success || !res.data) {
        setFeedback({ tone: "error", text: res.error ?? "Backup failed." });
        router.refresh();
        return;
      }
      const deletedNote =
        res.data.deletedPrevious > 0
          ? ` Deleted ${res.data.deletedPrevious} previous backup(s).`
          : "";
      setFeedback({
        tone: "success",
        text: `Full backup completed: ${res.data.filename} (${formatBytes(res.data.sizeBytes)}).${deletedNote}`,
      });
      router.refresh();
    } finally {
      setRunning(false);
    }
  }

  // Save directly into a user-selected folder outside the VM (Chromium File System Access API)
  async function handleSaveToExternalFolder() {
    if (!latestFile) return;
    setFeedback(null);
    const picker = (
      window as unknown as {
        showDirectoryPicker?: (opts?: { mode?: "readwrite" }) => Promise<{
          name: string;
          getFileHandle: (
            name: string,
            opts: { create: boolean },
          ) => Promise<{
            createWritable: () => Promise<{
              write: (chunk: Blob) => Promise<void>;
              close: () => Promise<void>;
            }>;
          }>;
        }>;
      }
    ).showDirectoryPicker;

    if (!picker) {
      const link = document.createElement("a");
      link.href = "/api/backup/download";
      link.download = latestFile.filename;
      link.click();
      return;
    }

    setSavingExternal(true);
    try {
      const dirHandle = await picker({ mode: "readwrite" });
      const res = await fetch("/api/backup/download", { cache: "no-store" });
      if (!res.ok) {
        setFeedback({ tone: "error", text: "Could not fetch latest backup file." });
        return;
      }
      const blob = await res.blob();
      const fileHandle = await dirHandle.getFileHandle(latestFile.filename, {
        create: true,
      });
      const writable = await fileHandle.createWritable();
      await writable.write(blob);
      await writable.close();
      setFeedback({
        tone: "success",
        text: `Saved ${latestFile.filename} to folder "${dirHandle.name}" on your device.`,
      });
    } catch (err) {
      if ((err as { name?: string })?.name === "AbortError") return;
      setFeedback({ tone: "error", text: "Could not save to selected folder." });
    } finally {
      setSavingExternal(false);
    }
  }

  return (
    <div className="space-y-6">
      {feedback ? (
        <div
          role={feedback.tone === "error" ? "alert" : "status"}
          className={`flex items-start gap-2.5 rounded-[var(--radius-inner)] border px-4 py-3 text-[13px] ${
            feedback.tone === "success"
              ? "border-[#89947B]/40 bg-[#89947B]/12 text-[#334027]"
              : "border-[#E7C0B8] bg-danger-soft text-danger"
          }`}
        >
          {feedback.tone === "success" ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          <span>{feedback.text}</span>
        </div>
      ) : null}

      {/* Obsidian Command Hero Status Card */}
      <section className="rounded-[var(--radius-outer)] bg-[var(--color-obsidian-espresso)] p-6 sm:p-8 text-warm-white shadow-[var(--shadow-elevated)]">
        <div className="grid gap-6 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-6 space-y-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold ${
                  s.last_status === "success"
                    ? "bg-[#89947B]/25 text-[#D8E5C8]"
                    : s.last_status === "failed"
                      ? "bg-[#D65A31]/30 text-[#F6C2B2]"
                      : "bg-warm-white/12 text-soft-oat/80"
                }`}
              >
                <DatabaseBackup className="h-3.5 w-3.5" aria-hidden="true" />
                {statusLabel}
              </span>
              <span className="text-[12px] text-soft-oat/60">
                Single-latest retention active
              </span>
            </div>

            <p className="font-display text-[clamp(1.7rem,3.2vw,2.5rem)] font-bold leading-[1.05] tracking-[-0.03em] tabular-nums">
              {latestFile ? formatBytes(latestFile.sizeBytes) : "No backup yet"}
            </p>

            <p className="text-[12.5px] text-soft-oat/65 break-all">
              {latestFile
                ? `${latestFile.filename} · ${formatDateTime(latestFile.modifiedAt, data.timezone)}`
                : "Run a backup now or enable the daily schedule below."}
            </p>

            {s.last_status === "failed" && s.last_error ? (
              <p className="rounded-lg bg-[#D65A31]/20 px-3 py-2 text-[12px] text-[#FAD1C5]">
                Last error: {s.last_error}
              </p>
            ) : null}
          </div>

          <div className="lg:col-span-6 flex flex-wrap gap-2.5 lg:justify-end">
            <button
              type="button"
              onClick={handleRunNow}
              disabled={running}
              className="inline-flex h-10 items-center gap-2 rounded-[var(--radius-control)] bg-[var(--color-signal-terracotta)] px-4 text-[13px] font-semibold text-warm-white hover:bg-[var(--color-signal-terracotta-hover)] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {running ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Play className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{running ? "Backing up…" : "Run backup now"}</span>
            </button>

            {latestFile ? (
              <>
                <button
                  type="button"
                  onClick={handleSaveToExternalFolder}
                  disabled={savingExternal}
                  className="inline-flex h-10 items-center gap-2 rounded-[var(--radius-control)] border border-warm-white/22 bg-warm-white/8 px-4 text-[13px] font-semibold text-warm-white hover:bg-warm-white/14 disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {savingExternal ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <HardDriveDownload className="h-4 w-4" aria-hidden="true" />
                  )}
                  <span>Save to folder</span>
                </button>
                <a
                  href="/api/backup/download"
                  className="inline-flex h-10 items-center gap-2 rounded-[var(--radius-control)] border border-warm-white/22 bg-transparent px-4 text-[13px] font-semibold text-warm-white hover:bg-warm-white/10 transition-colors"
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  <span>Download</span>
                </a>
              </>
            ) : null}
          </div>
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Daily Cron Job Toggle & Time */}
        <section className="lg:col-span-5 rounded-[var(--radius-outer)] border border-[var(--color-obsidian-espresso)]/10 bg-warm-white p-6 space-y-5">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <h2 className="font-display text-[18px] font-semibold tracking-[-0.02em] text-[var(--color-obsidian-espresso)]">
                Daily automatic backup
              </h2>
              <p className="text-[12.5px] text-muted-coffee">
                Runs once every day and automatically deletes the previous backup after the new full dump completes.
              </p>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={cronEnabled}
              aria-label="Toggle daily backup cron job"
              disabled={togglingCron}
              onClick={handleToggleCron}
              className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors cursor-pointer disabled:opacity-60 ${
                cronEnabled
                  ? "border-[var(--color-signal-terracotta)] bg-[var(--color-signal-terracotta)]"
                  : "border-[var(--color-obsidian-espresso)]/20 bg-[var(--color-alabaster)]"
              }`}
            >
              <span
                className={`inline-block h-5 w-5 rounded-full bg-warm-white shadow-sm transition-transform duration-150 ${
                  cronEnabled ? "translate-x-6" : "translate-x-0.5"
                }`}
              />
            </button>
          </div>

          <div className="rounded-[var(--radius-inner)] border border-[var(--color-obsidian-espresso)]/10 bg-[var(--color-alabaster)]/60 p-4 space-y-2 text-[12.5px]">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-muted-coffee">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                Cron status
              </span>
              <span className="font-semibold text-[var(--color-obsidian-espresso)]">
                {cronEnabled ? "Enabled" : "Paused"}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-coffee">Scheduled time</span>
              <span className="font-semibold tabular-nums text-[var(--color-obsidian-espresso)]">
                {scheduleTime} ({data.timezone})
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-coffee">Last completed</span>
              <span className="font-medium tabular-nums text-[var(--color-obsidian-espresso)]">
                {formatDateTime(s.last_run_at, data.timezone)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-muted-coffee">
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Previous pruned
              </span>
              <span className="font-medium tabular-nums text-[var(--color-obsidian-espresso)]">
                {s.deleted_previous_count} file(s)
              </span>
            </div>
          </div>
        </section>

        {/* Folder Configuration Card */}
        <section className="lg:col-span-7 rounded-[var(--radius-outer)] border border-[var(--color-obsidian-espresso)]/10 bg-warm-white p-6">
          <form onSubmit={handleSaveSettings} className="space-y-4">
            <div className="space-y-1">
              <h2 className="font-display text-[18px] font-semibold tracking-[-0.02em] text-[var(--color-obsidian-espresso)]">
                Backup folder &amp; schedule
              </h2>
              <p className="text-[12.5px] text-muted-coffee">
                Configure where the full PostgreSQL dump is saved. Only the latest file is kept; older backups are auto-removed.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-[1fr_140px]">
              <div>
                <Label htmlFor="backup-dir">Backup folder path</Label>
                <div className="relative">
                  <FolderOpen
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-coffee"
                    aria-hidden="true"
                  />
                  <Input
                    id="backup-dir"
                    value={targetDir}
                    onChange={(e) => setTargetDir(e.target.value)}
                    placeholder={data.rootMountDir}
                    className="pl-9 font-mono text-[12.5px]"
                    required
                  />
                </div>
              </div>

              <div>
                <Label htmlFor="backup-time">Daily time (24h)</Label>
                <Input
                  id="backup-time"
                  type="time"
                  value={scheduleTime}
                  onChange={(e) => setScheduleTime(e.target.value)}
                  required
                />
              </div>
            </div>

            {!data.folderWritable && data.folderError ? (
              <p className="rounded-lg border border-[#E7C0B8] bg-danger-soft px-3 py-2 text-[12px] text-danger">
                {data.folderError}
              </p>
            ) : null}

            <div className="rounded-[var(--radius-inner)] border border-[var(--color-obsidian-espresso)]/10 bg-[var(--color-alabaster)]/60 p-3.5 text-[12px] text-muted-coffee space-y-1.5">
              <p>
                <strong className="text-[var(--color-obsidian-espresso)]">
                  Host folder mounted outside container:
                </strong>{" "}
                <code className="font-mono text-[11.5px] text-[var(--color-obsidian-espresso)]">
                  {data.hostMountDir}
                </code>{" "}
                →{" "}
                <code className="font-mono text-[11.5px] text-[var(--color-obsidian-espresso)]">
                  {data.rootMountDir}
                </code>
              </p>
              <p>
                To automatically save daily backups into any other external folder,
                NAS, USB drive, or cloud-synced mount (such as rclone/NFS/SMB)
                outside the VM, point{" "}
                <code className="font-mono text-[11.5px] text-[var(--color-obsidian-espresso)]">
                  BACKUP_HOST_DIR
                </code>{" "}
                in your server <code className="font-mono text-[11.5px]">.env</code>{" "}
                to that path and restart the container. For a one-time copy to your
                own computer, click <strong>Save to folder</strong> above.
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              <Button
                type="button"
                variant="outline"
                disabled={testing}
                onClick={handleTestFolder}
              >
                {testing ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : null}
                Test folder
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : null}
                Save settings
              </Button>
            </div>
          </form>
        </section>
      </div>

      {/* On-disk Backup Files */}
      <section className="rounded-[var(--radius-outer)] border border-[var(--color-obsidian-espresso)]/10 bg-warm-white overflow-hidden">
        <div className="border-b border-[var(--color-obsidian-espresso)]/10 px-6 py-4">
          <h2 className="font-display text-[17px] font-semibold tracking-[-0.02em] text-[var(--color-obsidian-espresso)]">
            Files in backup folder
          </h2>
          <p className="text-[12px] text-muted-coffee">
            PostgreSQL custom-format dump (<code className="font-mono">.dump</code>). Restore anytime with{" "}
            <code className="font-mono">pg_restore --clean --no-owner</code>.
          </p>
        </div>

        {data.files.length === 0 ? (
          <p className="px-6 py-8 text-center text-[13px] text-muted-coffee">
            No backup files found in{" "}
            <code className="font-mono">{s.target_dir}</code> yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[var(--color-alabaster)]/70 text-left text-[12px] font-semibold text-muted-coffee">
                <tr>
                  <th className="px-6 py-3">Filename</th>
                  <th className="px-4 py-3">Size</th>
                  <th className="px-4 py-3">Created</th>
                  <th className="px-6 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-obsidian-espresso)]/8 tabular-nums">
                {data.files.map((file) => (
                  <tr key={file.filename}>
                    <th scope="row" className="px-6 py-3 text-left font-mono text-[12.5px] font-medium text-[var(--color-obsidian-espresso)]">
                      {file.filename}
                    </th>
                    <td className="px-4 py-3 text-muted-coffee">
                      {formatBytes(file.sizeBytes)}
                    </td>
                    <td className="px-4 py-3 text-muted-coffee">
                      {formatDateTime(file.modifiedAt, data.timezone)}
                    </td>
                    <td className="px-6 py-3 text-right">
                      <a
                        href="/api/backup/download"
                        className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[var(--color-signal-terracotta)] hover:underline"
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        Download
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
