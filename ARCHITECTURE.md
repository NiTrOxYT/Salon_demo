# AVENIQ SalonOS — Architecture Overview

AVENIQ SalonOS uses a **Modular Monolith** architecture: one Next.js application connected to one PostgreSQL database via Supabase, divided into clean, self-contained business modules.

---

## High-Level Data Flow

```text
Browser (Owner / Staff)
   │
   ▼
Next.js Proxy (src/proxy.ts)
   │  Refreshes Supabase Auth session cookie & redirects unauthenticated users
   ▼
App Router Pages (src/app/(dashboard)/**)
   │  Calls requireSession() on the server (reads user + salon_members role)
   ▼
Feature Modules (src/features/**)
   ├── services/      -> Reads data from Supabase (scoped by salon_id + RLS)
   ├── actions/       -> Server Actions: Zod validation -> permission check -> DB write -> audit log
   ├── validations/   -> Zod schemas (never trust raw browser input)
   └── components/    -> UI built from src/components/ui/
   ▼
Supabase PostgreSQL
   └── Row-Level Security (RLS) enforces tenant isolation & role rules on EVERY table
```

---

## Core Architectural Principles

1. **Company vs. Salon Branding:** `AVENIQ` / `AVENIQ SalonOS` is the platform brand (`src/config/app.config.ts`). Each salon configures its own name, logo, address, phone, GSTIN, and invoice footer in `salons`, `branches`, and `business_settings`.
2. **Multi-Tenant From Day One:** Every salon-owned table carries `salon_id` (and `branch_id` where operational). RLS helper functions derive allowed salons exclusively from `auth.uid()` and `public.salon_members` — never from client-supplied `salon_id` or `role`.
3. **Database-Enforced Safety:**
   - **No double booking:** `appointments` includes a `btree_gist` exclusion constraint blocking overlapping active time ranges per employee (including buffer time).
   - **Financial integrity:** Triggers prevent deleting or altering amounts on finalized/paid invoices and succeeded payments.
   - **Ledger accounting:** Inventory adjustments use `stock_movements` rather than silent overwrites; wallet changes use `customer_wallet_transactions`.
4. **Provider-Independent Integrations:** `src/integrations/` defines contracts for payments, email, printing, and messaging so external providers can be swapped without touching core features. **WhatsApp is intentionally excluded.**
5. **No Business Logic Inside Routes:** `src/app/` handles routing, metadata, and auth gating; business logic lives in `src/features/`.
