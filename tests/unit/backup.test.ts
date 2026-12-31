import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  formatBytes,
  isBackupFilename,
  shouldRunDailyBackup,
  validateBackupDir,
} from "../../src/features/backup/utils/backup-helpers";

describe("Backup helpers", () => {
  it("validates backup directories strictly within allowed mount root", () => {
    assert.deepEqual(validateBackupDir("/backups", "/backups"), {
      ok: true,
      resolved: "/backups",
    });
    assert.deepEqual(validateBackupDir("/backups/daily", "/backups"), {
      ok: true,
      resolved: "/backups/daily",
    });
    assert.equal(validateBackupDir("/backups/../etc", "/backups").ok, false);
    assert.equal(validateBackupDir("/tmp/other", "/backups").ok, false);
    assert.equal(validateBackupDir("relative/path", "/backups").ok, false);
    assert.equal(validateBackupDir("", "/backups").ok, false);
  });

  it("matches only managed backup filenames", () => {
    assert.equal(isBackupFilename("salonos-backup-2026-12-31_020015.dump"), true);
    assert.equal(isBackupFilename("salonos-backup-2026-12-31_020015.dump.tmp"), false);
    assert.equal(isBackupFilename("important-notes.txt"), false);
  });

  it("decides daily cron execution accurately in salon timezone", () => {
    // 2026-12-31 02:05 IST == 2026-12-30 20:35 UTC
    const now = new Date("2026-12-30T20:35:00.000Z");

    assert.equal(
      shouldRunDailyBackup(
        {
          cron_enabled: true,
          schedule_time: "02:00",
          last_run_date: "2026-12-30",
          last_status: "success",
        },
        now,
        "Asia/Kolkata",
      ),
      true,
    );

    assert.equal(
      shouldRunDailyBackup(
        {
          cron_enabled: true,
          schedule_time: "02:00",
          last_run_date: "2026-12-31",
          last_status: "success",
        },
        now,
        "Asia/Kolkata",
      ),
      false,
    );

    assert.equal(
      shouldRunDailyBackup(
        {
          cron_enabled: false,
          schedule_time: "02:00",
          last_run_date: null,
          last_status: null,
        },
        now,
        "Asia/Kolkata",
      ),
      false,
    );

    assert.equal(
      shouldRunDailyBackup(
        {
          cron_enabled: true,
          schedule_time: "03:00",
          last_run_date: null,
          last_status: null,
        },
        now,
        "Asia/Kolkata",
      ),
      false,
    );
  });

  it("formats byte sizes cleanly", () => {
    assert.equal(formatBytes(512), "512 B");
    assert.equal(formatBytes(2048), "2.0 KB");
    assert.equal(formatBytes(2 * 1024 * 1024), "2.00 MB");
  });
});
