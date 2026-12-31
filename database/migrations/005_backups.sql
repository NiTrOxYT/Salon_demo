-- Automated daily PostgreSQL backups with single-latest retention
CREATE TABLE IF NOT EXISTS public.backup_settings (
  salon_id uuid PRIMARY KEY REFERENCES public.salons(id) ON DELETE CASCADE,
  cron_enabled boolean NOT NULL DEFAULT true,
  schedule_time text NOT NULL DEFAULT '02:00' CHECK (schedule_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  target_dir text NOT NULL DEFAULT '/backups',
  last_run_at timestamptz,
  last_run_date text,
  last_status text CHECK (last_status IS NULL OR last_status IN ('running', 'success', 'failed')),
  last_error text,
  last_filename text,
  last_file_size_bytes bigint,
  last_file_path text,
  deleted_previous_count integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);
