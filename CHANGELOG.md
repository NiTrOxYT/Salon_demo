# Changelog

All notable changes to **AVENIQ SalonOS** are documented in this file.

## [1.0.0] — 2026-12-28 (Phase 6 — Production Readiness)

### Added
- Security headers (`X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `Strict-Transport-Security`) and disabled `X-Powered-By`.
- Automated PostgreSQL backup script (`scripts/backup-db.sh`) with `gzip -t` integrity verification and 14-day retention.
- Live smoke-test suite (`scripts/smoke-test.sh`) verifying all public routes, auth redirects, and security headers.
- Production readiness checklist (`docs/06-Deployment/production-checklist.md`).

## [0.5.0] — 2026-12-28 (Phase 5 — Public Booking, Memberships & Notifications)

### Added
- Public salon portal (`/booking`, `/menu`, `/stylists`) with salon-specific branding and live availability booking.
- Rate-limited public API endpoints (`/api/bookings/availability` and `POST /api/bookings`) with atomic customer upsert, double-booking protection, and automatic in-app notification creation.
- Memberships & Loyalty (`/memberships`) with plans, enrollments, and customer wallet transaction ledger.
- In-app Notifications page (`/notifications`) with mark-all-read action (no WhatsApp).
- Sliding-window rate limiter and unit test.

## [0.4.0] — 2026-12-28 (Phase 4 — Inventory, Expenses & Financial Reports)

### Added
- Inventory module (`/inventory`) with product catalogue, categories, suppliers, valuation KPIs, low-stock/expiry tracking, and atomic immutable `stock_movements` ledger.
- Expenses module (`/expenses`) with category tagging, vendor/reference tracking, and monthly totals.
- Financial Reports (`/reports`) with payment-method reconciliation, expense-by-category breakdown, daily operating profit ledger, and formula-safe CSV export.
- Unit tests for inventory valuation and stock movement delta calculations.

## [0.3.0] — 2026-12-28 (Phase 3 — POS, Billing & Employees)

### Added
- Pure billing calculation, GST, payment-status reconciliation, and commission engine with unit tests.
- POS & Billing (`/billing`) with unbilled appointment loader, walk-in multi-line invoicing, atomic sequential invoice numbering, and GST/discount controls.
- Invoice detail & print view (`/billing/invoices/[id]`) with split/partial payments, idempotency keys, separate refund records, and A4 / 80mm thermal browser print layouts.
- Employees module (`/employees`) with compensation models (`fixed_salary`, `percentage_commission`, `salary_plus_commission`), daily attendance logging, performance summary, and commission approval/payout ledger.
- Print stylesheet rules hiding navigation chrome on printed invoices and thermal receipts.

## [0.2.0] — 2026-12-28 (Phase 2 — Appointments & Customer CRM)

### Added
- Pure availability engine supporting working hours, break windows, approved leaves, buffer time, and "any available stylist" slot pooling.
- Authenticated `/api/availability` endpoint and Appointments page (`/appointments`) with Day/Week/Month views, booking dialog, reschedule dialog, status workflow, and Staff & Hours management tab.
- Customer CRM directory (`/customers`) with search, segmentation (`frequent`, `new`, `regular`, `inactive`), tags, consent tracking, and guest profile pages (`/customers/[id]`) with consultation notes and visit/service history.
- Seeded 2 sample stylists (with weekly schedules) and 3 sample customers (idempotent).
- Unit tests for availability engine and customer segmentation.

## [0.1.0] — 2026-12-27 (Phase 1 — Foundation)

### Added
- Next.js 16 App Router workspace with strict TypeScript and Tailwind CSS v4.
- Warm boutique design system tokens and reusable UI primitives (`Button`, `Card`, `Badge`, `Input`, `Select`, `Textarea`, `Label`, `Dialog`, `EmptyState`).
- Complete 34-table multi-tenant PostgreSQL schema (`supabase/migrations/00001_initial_schema.sql`), including double-booking exclusion constraint and immutable invoice/payment triggers.
- Row-Level Security policies for all 34 tables and 6 roles (`supabase/migrations/00002_rls_and_security.sql`).
- Development seed data (`supabase/seed.sql`) for one sample salon tenant.
- Supabase Auth pages (`/login`, `/forgot-password`, `/auth/callback`), session middleware, and server-side RBAC helpers.
- Responsive dashboard shell with role-filtered sidebar navigation.
- Owner Dashboard (`/dashboard`) with date-range filtering, live financial KPIs (booked, invoiced, collected, refunds, outstanding, expenses, operating profit), Recharts visualizations, and operational summary panels.
- Service Catalogue (`/services`) with categories, services, variants, buffer time, commission overrides, active/pause toggle, and audit logging.
- Salon Settings (`/settings`) for salon identity, flagship branch, tax rates, invoice defaults, and booking slot intervals.
- Provider-independent integration interfaces (`payments`, `email`, `printing`, `messaging` — WhatsApp excluded).
- Health check endpoint (`/api/health`).
- Unit tests (`tests/unit/`) and full project documentation (`docs/`).
