# Deployment & Environments

## Environments

- **Development (local):** `.env.local` connected to a dedicated dev Supabase project or local Supabase CLI stack (`supabase start`). Optional `supabase/seed.sql` allowed.
- **Staging:** Separate Supabase project with production-equivalent migrations and RLS enabled. No real customer data.
- **Production:** Managed Supabase project with daily automated backups & Point-in-Time Recovery (PITR) enabled, strict `SUPABASE_SERVICE_ROLE_KEY` stored only in host secret storage, and **never** running `supabase/seed.sql`.

## Pre-Deployment Checklist

1. Run `npm run typecheck`, `npm run lint`, `npm test`, and `npm run build` with zero errors.
2. Confirm all migrations in `supabase/migrations/` are applied cleanly.
3. Verify RLS is enabled on every table (`select tablename, rowsecurity from pg_tables where schemaname = 'public';`).
4. Verify `/api/health` returns `200 OK` with `database.configured: true`.
5. Confirm `NEXT_PUBLIC_APP_URL` matches the deployed HTTPS domain and Supabase Auth redirect URLs include `<DOMAIN>/auth/callback`.
