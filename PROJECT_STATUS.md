# AVENIQ SalonOS — Project Status

**Last Updated:** 2026-12-28
**Active Phase:** Phase 6 — Production Readiness (Complete · v1.0.0)

---

## Completed Features (Phase 1)

- [x] Repository scaffolding (Next.js 16 App Router, strict TypeScript, Tailwind CSS v4)
- [x] Modular monolith folder structure (`src/app`, `src/features`, `src/components`, `src/lib`, `src/integrations`, `src/config`, `src/types`, `supabase`, `docs`, `tests`)
- [x] Luxury warm design system & centralized CSS tokens (`Ivory`, `Soft Oat`, `Warm White`, `Deep Espresso`, `Muted Coffee`, `Caramel`, `Terracotta`, `Sage`)
- [x] Complete 34-table normalized PostgreSQL schema migration (`supabase/migrations/00001_initial_schema.sql`)
- [x] Database-level double-booking prevention (`btree_gist` exclusion constraint on `appointments`)
- [x] Database-level immutable financial triggers on paid invoices & succeeded payments
- [x] Row-Level Security (RLS) & tenant-isolation migration covering all 34 tables and 6 roles (`supabase/migrations/00002_rls_and_security.sql`)
- [x] Development seed file for one sample salon tenant (`supabase/seed.sql`, separate from AVENIQ branding)
- [x] Supabase Auth integration (login, logout, password recovery, callback route, session middleware)
- [x] Server-side RBAC helper & permission matrix (`owner`, `admin`, `receptionist`, `stylist`, `accountant`, `inventory_manager`)
- [x] Responsive application shell & role-filtered navigation sidebar
- [x] Owner Dashboard backed by live Supabase queries & date-range filter (`today`, `yesterday`, `7d`, `30d`, `this_month`, `last_month`, `custom`)
- [x] Service Catalogue CRUD (categories, services, pricing variants, duration, buffer time, commission overrides, active/pause toggle, audit logs)
- [x] Salon Settings page (salon identity, flagship branch, GST/tax rate, invoice prefix, booking slot defaults)
- [x] Provider-independent integration interfaces (`payments`, `email`, `printing`, `messaging` — **no WhatsApp implementation**)
- [x] `/api/health` endpoint reporting app version & database configuration status
- [x] Unit tests for RBAC permissions, financial aggregation math, formatting utilities, and Zod schemas
- [x] Full documentation suite (`README`, `ARCHITECTURE`, `DEVELOPMENT_GUIDE`, `CHANGELOG`, `docs/`)

---

## Features Under Development

None — Phase 1 foundation is ready pending connection to a live Supabase project.

---

## Completed Features (Phase 2 — Appointments & CRM)

- [x] Availability Engine (`src/features/appointments/services/availability.engine.ts`) respecting working hours, break windows, approved leaves, existing bookings + buffer time, and "any available stylist" pooling
- [x] Authenticated `/api/availability` endpoint for live slot computation
- [x] Appointments module (`/appointments`) with Day, Week, and Month views, stylist filter, booking creation (walk-in, phone, staff, online, multi-service), rescheduling, cancellation, no-show, and full 7-status workflow
- [x] Database exclusion-constraint (`23P01`) double-booking protection surfaced cleanly in Server Actions
- [x] Staff & Hours management tab (add quick stylists, edit weekly shifts & break windows, block approved leave dates)
- [x] Customer CRM directory (`/customers`) with search, segment filter (`frequent`, `new`, `regular`, `inactive`), tags, consent checkboxes, and create/edit dialogs
- [x] Customer profile page (`/customers/[id]`) with visit history, total & average spending, last visit, previous services, invoice history, and consultation notes
- [x] Unit tests for availability engine and customer segmentation (`21/21` passing)

## Completed Features (Phase 3 — POS, Billing & Employees)

- [x] Pure billing & commission math engine (`src/features/billing/services/billing-math.ts`)
- [x] POS & Billing (`/billing`): bill directly from completed/checked-in appointments or create walk-in invoices with multi-line service/product items, discounts, configurable GST, and atomic sequential invoice numbering
- [x] Invoice detail & printable receipt page (`/billing/invoices/[id]`): split/partial payments (`cash`, `upi`, `card`, `bank_transfer`, `wallet`), duplicate payment prevention via `idempotency_key`, separate refund records, A4 invoice & 80mm thermal print modes
- [x] Automatic commission accrual upon full payment (respecting employee compensation model & service commission override), tracked separately from fixed salary
- [x] Employees module (`/employees`): profile CRUD, compensation models (`fixed_salary`, `percentage_commission`, `salary_plus_commission`), attendance tracking, performance summaries, and commission approval/payout ledger
- [x] Unit tests for billing math & commissions (`26/26` passing)

## Completed Features (Phase 4 — Inventory, Expenses & Financial Reports)

- [x] Inventory (`/inventory`): product catalogue, categories, suppliers, cost & retail valuation, low-stock & expiry tracking, and immutable `stock_movements` ledger (purchase, retail sale, service consumption, adjustments, expiry, returns)
- [x] Expenses (`/expenses`): monthly totals, category & payment-method tracking, vendor & reference recording
- [x] Financial Reports (`/reports`): payment-method reconciliation, expenses by category, daily operating-profit ledger (explicitly distinguished from audited net profit), and formula-safe CSV export
- [x] Unit tests for inventory valuation & signed stock movement deltas (`28/28` passing)

## Completed Features (Phase 5 — Customer Experience & Retention)

- [x] Public customer portal (`/booking`, `/menu`, `/stylists`) branded to the salon tenant with real-time slot selection and instant confirmation
- [x] Rate-limited public APIs (`/api/bookings/availability`, `POST /api/bookings`) with server-side availability re-checks, DB exclusion constraint handling (`23P01`), customer upsert, and automatic in-app notifications
- [x] Memberships & Loyalty (`/memberships`): plans CRUD, enrollments with calculated expiry & credits, and customer wallet ledger preventing negative balances
- [x] In-App Notifications (`/notifications`): live alert list with mark-all-read action (WhatsApp excluded)
- [x] Unit test for sliding-window rate limiter (`29/29` passing)

## Completed Features (Phase 6 — Production Readiness)

- [x] Security headers (`X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `HSTS`) and `poweredByHeader: false`
- [x] Automated PostgreSQL backup script (`scripts/backup-db.sh`) with `gzip -t` integrity check & 14-day retention
- [x] Production smoke-test script (`scripts/smoke-test.sh`) covering public routes, protected redirects, and security headers
- [x] Database constraint/trigger audit & live backup verification on `100.67.82.44`
- [x] Production handover checklist (`docs/06-Deployment/production-checklist.md`)

## Pending Features (Future Enhancements)

- Optional Razorpay online payment adapter (`src/integrations/payments/`)
- Optional email notification provider (`src/integrations/email/`) for password reset and booking confirmations
- Redis/DB-backed rate limiter if horizontally scaling beyond 1 app container
- Off-site backup replication and periodic restore drills
- WhatsApp remains intentionally excluded per business requirements

---

## Known Bugs & Limitations

- Deployed alongside `local-cafe` on `100.67.82.44` (`127.0.0.1:3002:3000`) using self-hosted PostgreSQL 16 Alpine (`aveniq_salonos_db`) instead of Supabase, matching the `local-cafe` Docker architecture.
- Password-reset email delivery requires configuring an email provider in `EMAIL_PROVIDER` (Phase 5).
- WhatsApp integration is intentionally excluded per business requirements.

---

## Next Development Tasks

1. Rotate the Cloudflare Tunnel token and initial owner password in `~/aveniq-salonos/.env`.
2. Set `SEED_SAMPLE_DATA=false` and remove `SEED_OWNER_PASSWORD` once your real team accounts are configured.
3. Configure an email provider (`EMAIL_PROVIDER`) when ready for automated password recovery and booking emails.
