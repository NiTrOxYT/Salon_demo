#!/usr/bin/env bash
# ==============================================================================
# AVENIQ SalonOS — Automated PostgreSQL Backup Script
# Mirrors local-cafe's backup convention with gzip compression & 14-day retention.
# ==============================================================================
set -euo pipefail

BACKUP_DIR="${BACKUP_DIR:-$HOME/salonos-backups}"
CONTAINER_NAME="${DB_CONTAINER:-aveniq_salonos_db}"
DB_USER="${POSTGRES_USER:-salonos}"
DB_NAME="${POSTGRES_DB:-aveniq_salonos}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"

mkdir -p "$BACKUP_DIR"
chmod 700 "$BACKUP_DIR"

STAMP="$(date +%Y%m%d-%H%M%S)"
OUT_FILE="${BACKUP_DIR}/aveniq-salonos-${STAMP}.sql.gz"

docker exec "$CONTAINER_NAME" pg_dump -U "$DB_USER" -d "$DB_NAME" --no-owner --no-acl \
  | gzip -9 > "$OUT_FILE"

# Verify archive integrity immediately
gzip -t "$OUT_FILE"
SIZE="$(du -h "$OUT_FILE" | cut -f1)"
echo "[backup] Verified backup written: ${OUT_FILE} (${SIZE})"

# Prune backups older than retention window
find "$BACKUP_DIR" -name 'aveniq-salonos-*.sql.gz' -type f -mtime +"$RETENTION_DAYS" -delete
echo "[backup] Retention enforced (${RETENTION_DAYS} days)."
