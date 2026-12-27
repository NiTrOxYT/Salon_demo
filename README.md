# AVENIQ SalonOS

**AVENIQ SalonOS** is a multi-tenant salon management and business automation SaaS built by **AVENIQ** for modern boutique salons.

It starts lean for a single-branch salon (1–5 staff) while maintaining a database and security architecture designed for multiple salon businesses, branches, roles, and growing transaction volume.

> **Current Stage:** Phase 1 — Foundation (Completed & verified locally; awaiting live Supabase credentials).
> **Scope Note:** WhatsApp integration is intentionally excluded from the current scope. Notifications use in-app delivery and a provider-independent email interface.

---

## Tech Stack

- **Frontend:** Next.js 16 (App Router), React 19, TypeScript (strict), Tailwind CSS v4, Radix Dialog/Slot, Lucide Icons, Recharts
- **Backend:** Next.js Server Actions & Route Handlers, PostgreSQL 16 (self-hosted in Docker, `pg` driver), DB-backed HttpOnly sessions (`crypto.scrypt` password hashing)
- **Validation & Utils:** Zod, React Hook Form, date-fns
- **Architecture:** Modular Monolith (feature-based modules, centralized auth/RBAC, provider-independent integrations)

---

## Prerequisites

- **Node.js** 20+ (tested on Node 22)
- **npm** 10+
- **Docker** & **Docker Compose** (recommended, mirrors `local-cafe`), OR local PostgreSQL 16+

---

## Quick Start

1. **Configure environment variables:**
   ```bash
   cp .env.example .env
   ```
   Set strong values for `POSTGRES_PASSWORD`, `SEED_OWNER_EMAIL`, and `SEED_OWNER_PASSWORD`.

2. **Start with Docker Compose (recommended):**
   ```bash
   docker compose up -d --build
   ```
   The app automatically applies SQL migrations (`database/migrations/`), optionally seeds demo data (`SEED_SAMPLE_DATA=true`), creates the initial Owner account, and serves on `http://127.0.0.1:3002`.

3. **Health check:**
   ```bash
   curl http://127.0.0.1:3002/api/health
   ```

---

## Useful Commands

| Command | Purpose |
| :--- | :--- |
| `npm run dev` | Start local development server |
| `npm run build` | Production build |
| `npm run start` | Run production build |
| `npm run typecheck` | TypeScript strict check (`tsc --noEmit`) |
| `npm run lint` | ESLint check |
| `npm test` | Run unit tests (`tsx --test`) |

---

## Documentation Index

- [`PROJECT_STATUS.md`](./PROJECT_STATUS.md) — Current progress, completed features, known limitations, next steps
- [`DEVELOPMENT_GUIDE.md`](./DEVELOPMENT_GUIDE.md) — Plain-English map of where to make changes
- [`ARCHITECTURE.md`](./ARCHITECTURE.md) — How frontend, business logic, backend, and database fit together
- [`CHANGELOG.md`](./CHANGELOG.md) — Version history
- [`docs/01-Getting-Started/setup.md`](./docs/01-Getting-Started/setup.md)
- [`docs/02-Architecture/security-and-rls.md`](./docs/02-Architecture/security-and-rls.md)
- [`docs/03-Features/phase-1-modules.md`](./docs/03-Features/phase-1-modules.md)
- [`docs/04-Database/schema-overview.md`](./docs/04-Database/schema-overview.md)
- [`docs/05-User-Guides/owner-quickstart.md`](./docs/05-User-Guides/owner-quickstart.md)
- [`docs/06-Deployment/environments.md`](./docs/06-Deployment/environments.md)
