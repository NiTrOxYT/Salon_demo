export interface BackupSettings {
  salon_id: string;
  cron_enabled: boolean;
  schedule_time: string;
  target_dir: string;
  last_run_at: string | null;
  last_run_date: string | null;
  last_status: "running" | "success" | "failed" | null;
  last_error: string | null;
  last_filename: string | null;
  last_file_size_bytes: number | null;
  last_file_path: string | null;
  deleted_previous_count: number;
  updated_at: string;
}

export interface BackupFileInfo {
  filename: string;
  sizeBytes: number;
  modifiedAt: string;
}

export interface BackupPageData {
  settings: BackupSettings;
  files: BackupFileInfo[];
  hostMountDir: string;
  rootMountDir: string;
  folderWritable: boolean;
  folderError: string | null;
  timezone: string;
}
