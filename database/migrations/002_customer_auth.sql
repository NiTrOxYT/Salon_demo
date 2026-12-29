-- =============================================================================
-- AVENIQ SalonOS — Migration 002: Customer Accounts & Portal Sessions
-- =============================================================================
-- Separate from staff public.users / public.user_sessions so customers can
-- NEVER access staff workspace routes.
-- =============================================================================

alter table public.customers
  add column if not exists password_hash text,
  add column if not exists last_login_at timestamptz;

create table if not exists public.customer_sessions (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons(id) on delete cascade,
  customer_id uuid not null references public.customers(id) on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz not null,
  revoked_at timestamptz,
  user_agent text,
  created_at timestamptz not null default now()
);

create index if not exists idx_customer_sessions_customer
  on public.customer_sessions (customer_id, expires_at desc);

create index if not exists idx_customers_salon_email_lower
  on public.customers (salon_id, lower(email))
  where email is not null;
