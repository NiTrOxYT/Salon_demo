# AVENIQ SalonOS — Development Guide (Plain English)

This guide explains **where to go when you want to change something** — even if you are not a programmer.

---

## Big Picture Folder Map

| Folder | What lives here |
| :--- | :--- |
| `src/app/` | The pages and URLs visitors and staff see (e.g. `/login`, `/dashboard`, `/services`, `/settings`). |
| `src/features/` | The real business logic for each area of the salon, separated into clean folders (`dashboard`, `services`, `settings`). |
| `src/components/` | Reusable building blocks like buttons, cards, dialogs, tables, and the sidebar menu. |
| `src/config/` | Simple settings files: app name, sidebar menu items, role permissions, feature toggles. |
| `src/lib/` | Shared helpers: database connections, login/session checks, currency/date formatting, validation rules. |
| `src/integrations/` | Plug-in contracts for future outside services (payments, email, printers, messaging). |
| `supabase/` | Database structure (`migrations/`), test data (`seed.sql`), and local database config. |
| `docs/` | Detailed guides organized by topic. |
| `tests/` | Automated checks to make sure math, validation, and permissions keep working. |

---

## Common Changes — Where to Edit

- **Change brand colors or fonts:** `src/app/globals.css` (palette tokens) and `src/app/layout.tsx` (fonts).
- **Change the product name or default currency:** `src/config/app.config.ts`.
- **Change the sidebar navigation:** `src/config/navigation.config.ts` and `src/components/layout/Sidebar.tsx`.
- **Modify employee roles or permissions:** `src/config/permissions.config.ts` (app permissions) and `supabase/migrations/00002_rls_and_security.sql` (database security).
- **Configure salon name, logo, address, phone, GST rate, or invoice prefix:** Use the **Salon Settings** screen in the app (`/settings`), backed by `src/features/settings/`.
- **Change dashboard revenue or profit calculations:** `src/features/dashboard/services/dashboard-math.ts`.
- **Change dashboard layout or charts:** `src/app/(dashboard)/dashboard/page.tsx` and `src/features/dashboard/components/`.
- **Change service creation, pricing, duration, or variants:** `src/features/services/`.
- **Change future appointment functionality (Phase 2):** Create `src/features/appointments/` following the same structure (`components/`, `services/`, `actions/`, `validations/`, `types/`, `index.ts`).
- **Change future invoice calculations (Phase 3):** Create `src/features/billing/` (with shared tax helper in `src/lib/formatting/currency.ts`).
- **Change future customer profiles (Phase 2):** Create `src/features/customers/`.
- **Turn future modules on/off:** `src/config/feature-flags.config.ts`.

---

## How to Add a New Feature Module

1. Create a lowercase folder under `src/features/<feature-name>/`.
2. Organize files into `components/`, `services/`, `actions/`, `validations/`, `types/`, and export the public API from `index.ts`.
3. Add a thin route page under `src/app/(dashboard)/<feature-name>/page.tsx` that calls `requireSession()` and renders your feature.
4. Register the link in `src/config/navigation.config.ts` with its required permission.
5. Add unit tests under `tests/unit/` and update `PROJECT_STATUS.md`.
