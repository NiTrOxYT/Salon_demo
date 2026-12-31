import type { Metadata } from "next";
import { requirePermission } from "@/lib/auth/session";
import { BackupClient, getBackupPageData } from "@/features/backup";

export const metadata: Metadata = {
  title: "Backup",
};

export default async function BackupPage() {
  const session = await requirePermission("settings:manage");
  const data = await getBackupPageData(session.salonId, session.timezone);

  return (
    <div className="space-y-8">
      <div className="space-y-1.5">
        <h1 className="font-display text-[clamp(2rem,3.6vw,3rem)] font-semibold leading-[0.98] tracking-[-0.035em] text-[var(--color-obsidian-espresso)]">
          Backup
          <span className="text-[var(--color-signal-terracotta)]">.</span>
        </h1>
        <p className="text-[13.5px] text-muted-coffee">
          Automated daily full database backups with single-latest retention and
          external folder storage for {session.salonName}.
        </p>
      </div>

      <BackupClient data={data} />
    </div>
  );
}
