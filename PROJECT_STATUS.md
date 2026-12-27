# AVENIQ SalonOS — Project Status

**Last Updated:** 2026-12-28
**Active Phase:** Phase 3 — POS, Billing & Employees (Complete)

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

## Pending Features (Future Phases)

- **Phase 4:** Inventory & suppliers, stock movement ledger, Expenses & financial reports
- **Phase 5:** Public customer booking website, in-app notifications, optional email notifications, Memberships, packages & loyalty wallets
- **Phase 6:** Full E2E test suite, security/RLS audit, performance tuning, backup verification, production deployment

---

## Known Bugs & Limitations

- Deployed alongside `local-cafe` on `100.67.82.44` (`127.0.0.1:3002:3000`) using self-hosted PostgreSQL 16 Alpine (`aveniq_salonos_db`) instead of Supabase, matching the `local-cafe` Docker architecture.
- Password-reset email delivery requires configuring an email provider in `EMAIL_PROVIDER` (Phase 5).
- WhatsApp integration is intentionally excluded per business requirements.

---

## Next Development Tasks

1. Connect a fresh Supabase project (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`).
2. Push `00001_initial_schema.sql` and `00002_rls_and_security.sql` and seed dev data.
3. Create the initial Owner user in Supabase Auth and link via `salon_members`.
4. Verify live login, dashboard queries, service CRUD, and settings update end-to-end.
5. Begin **Phase 2 — Appointments & Customer CRM**.
