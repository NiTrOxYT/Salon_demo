# Production Readiness Checklist & Handover

## Completed Hardening (v1.0.0)

- [x] **Security headers:** `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, `Strict-Transport-Security`, and `poweredByHeader: false` in `next.config.ts`.
- [x] **Auth & session security:** DB-backed `HttpOnly`, `SameSite=Lax`, `Secure` session cookies with SHA-256 hashed tokens and `crypto.scrypt` salted password hashes.
- [x] **Server-side authorization:** Every mutating Server Action checks `requirePermission(...)`, validates inputs with Zod, scopes SQL by `salon_id`, and writes `audit_logs`.
- [x] **Database integrity:** PostgreSQL `btree_gist` exclusion constraint blocks concurrent double-bookings (`23P01`); triggers guard finalized invoices and succeeded payments; unique `(salon_id, idempotency_key)` prevents duplicate payments/refunds.
- [x] **Network isolation:** PostgreSQL (`aveniq_salonos_db`) has no published host port; web app binds strictly to `127.0.0.1:3002:3000` behind Cloudflare Tunnel HTTPS (`https://salon-demo.theaveniq.site`).
- [x] **Automated backups:** `scripts/backup-db.sh` creates compressed `pg_dump` archives with immediate `gzip -t` verification and 14-day retention.
- [x] **Smoke tests:** `scripts/smoke-test.sh` checks all 20+ routes, auth redirects, and security headers.

## Recommended Post-Launch Owner Actions

1. **Rotate credentials** that appeared in setup chat (Cloudflare Tunnel token and initial `SEED_OWNER_PASSWORD` in `~/aveniq-salonos/.env`).
2. **Disable sample seeding** after initial setup (`SEED_SAMPLE_DATA=false` and remove `SEED_OWNER_PASSWORD` from `.env`).
3. **Update employee compensation models** under `/employees` if stylists earn commission.
4. **Add off-site backup sync** (e.g., `rclone` or S3) to mirror `~/salonos-backups/`.
5. **Restore drill:** Periodically restore the latest `.sql.gz` into a temporary DB to verify recovery end-to-end.
