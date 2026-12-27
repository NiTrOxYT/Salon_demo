-- =============================================================================
-- AVENIQ SalonOS — Migration 001: Self-Hosted PostgreSQL 16 Schema
-- =============================================================================
-- Matches the local-cafe deployment model: PostgreSQL 16 Alpine on internal
-- Docker network with built-in authentication tables (no Supabase required).
-- =============================================================================

create extension if not exists "pgcrypto";
create extension if not exists "btree_gist";

-- -----------------------------------------------------------------------------
-- Enums
-- -----------------------------------------------------------------------------
do $$ begin
  create type public.salon_role as enum (
    'owner',
    'admin',
    'receptionist',
    'stylist',
    'accountant',
    'inventory_manager'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.appointment_status as enum (
    'booked',
    'confirmed',
    'checked_in',
    'in_service',
    'completed',
    'cancelled',
    'no_show'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.booking_source as enum (
    'walk_in',
    'phone',
    'online',
    'staff',
    'other'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.invoice_status as enum (
    'draft',
    'issued',
    'partially_paid',
    'paid',
    'void',
    'refunded'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.payment_method as enum (
    'cash',
    'upi',
    'card',
    'bank_transfer',
    'wallet',
    'online'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.payment_status as enum (
    'pending',
    'succeeded',
    'failed',
    'cancelled'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.compensation_model as enum (
    'fixed_salary',
    'percentage_commission',
    'salary_plus_commission'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.stock_movement_type as enum (
    'purchase',
    'retail_sale',
    'service_consumption',
    'adjustment_in',
    'adjustment_out',
    'expired',
    'return_in',
    'return_out'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.wallet_tx_type as enum (
    'credit',
    'debit',
    'refund',
    'expiry',
    'adjustment'
  );
exception when duplicate_object then null; end $$;

-- -----------------------------------------------------------------------------
-- Shared Trigger Functions
-- -----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace function public.guard_finalized_invoice()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'DELETE' and old.status in ('partially_paid', 'paid', 'refunded') then
    raise exception 'Cannot delete an invoice with payment history (status: %)', old.status;
  end if;
  if tg_op = 'UPDATE' and old.status in ('paid', 'refunded') then
    if new.subtotal_amount is distinct from old.subtotal_amount
       or new.discount_amount is distinct from old.discount_amount
       or new.tax_amount is distinct from old.tax_amount
       or new.total_amount is distinct from old.total_amount then
      raise exception 'Cannot modify financial totals on a paid or refunded invoice. Create a refund record instead.';
    end if;
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

create or replace function public.guard_immutable_payment()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'DELETE' and old.status = 'succeeded' then
    raise exception 'Cannot delete a succeeded payment record. Record a refund instead.';
  end if;
  if tg_op = 'UPDATE' and old.status = 'succeeded' then
    if new.amount is distinct from old.amount
       or new.method is distinct from old.method
       or new.invoice_id is distinct from old.invoice_id then
      raise exception 'Cannot modify amount, method, or invoice on a succeeded payment.';
    end if;
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

-- -----------------------------------------------------------------------------
-- 0. LOCAL AUTHENTICATION TABLES
-- -----------------------------------------------------------------------------
create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (position('@' in email) > 1),
  password_hash text not null,
  full_name text not null default '',
  phone text,
  avatar_url text,
  is_active boolean not null default true,
  last_login_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.user_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz not null,
  revoked_at timestamptz,
  user_agent text,
  created_at timestamptz not null default now()
);

create table if not exists public.password_reset_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- 1. TENANTS, BRANCHES, MEMBERSHIPS & SETTINGS
-- -----------------------------------------------------------------------------
create table if not exists public.salons (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) >= 2),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  legal_name text,
  logo_url text,
  email text,
  phone text,
  website text,
  gstin text,
  currency_code text not null default 'INR' check (char_length(currency_code) = 3),
  timezone text not null default 'Asia/Kolkata',
  is_active boolean not null default true,
  is_public_booking_enabled boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.branches (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons(id) on delete cascade,
  name text not null check (char_length(trim(name)) >= 2),
  code text not null default 'MAIN',
  phone text,
  email text,
  address_line1 text,
  address_line2 text,
  city text,
  state text,
  postal_code text,
  country text not null default 'IN',
  opening_hours jsonb not null default '{}'::jsonb,
  is_primary boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (salon_id, code)
);

create table if not exists public.salon_members (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  default_branch_id uuid references public.branches(id) on delete set null,
  role public.salon_role not null,
  is_active boolean not null default true,
  invited_by uuid references public.users(id) on delete set null,
  accepted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (salon_id, user_id)
);

create table if not exists public.business_settings (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null unique references public.salons(id) on delete cascade,
  tax_enabled boolean not null default true,
  default_tax_rate numeric(5,2) not null default 18.00 check (default_tax_rate >= 0 and default_tax_rate <= 100),
  tax_label text not null default 'GST',
  invoice_prefix text not null default 'INV',
  invoice_next_number integer not null default 1 check (invoice_next_number >= 1),
  invoice_footer_note text default 'Thank you for visiting.',
  booking_slot_interval_minutes integer not null default 15 check (booking_slot_interval_minutes between 5 and 60),
  default_buffer_minutes integer not null default 10 check (default_buffer_minutes between 0 and 120),
  cancellation_window_hours integer not null default 12 check (cancellation_window_hours >= 0),
  allow_online_payment boolean not null default false,
  brand_primary_color text not null default '#9A6548',
  public_booking_path text,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- 2. EMPLOYEES, SCHEDULES, LEAVES & ATTENDANCE
-- -----------------------------------------------------------------------------
create table if not exists public.employees (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons(id) on delete cascade,
  branch_id uuid references public.branches(id) on delete set null,
  user_id uuid references public.users(id) on delete set null,
  employee_code text,
  full_name text not null check (char_length(trim(full_name)) >= 2),
  title text,
  phone text,
  email text,
  bio text,
  avatar_url text,
  compensation_model public.compensation_model not null default 'fixed_salary',
  base_salary numeric(12,2) not null default 0 check (base_salary >= 0),
  default_commission_pct numeric(5,2) not null default 0 check (default_commission_pct >= 0 and default_commission_pct <= 100),
  joined_on date,
  is_bookable boolean not null default true,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (salon_id, user_id)
);

create table if not exists public.employee_schedules (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons(id) on delete cascade,
  branch_id uuid not null references public.branches(id) on delete cascade,
  employee_id uuid not null references public.employees(id) on delete cascade,
  day_of_week smallint not null check (day_of_week between 0 and 6),
  start_time time not null,
  end_time time not null check (end_time > start_time),
  break_start_time time,
  break_end_time time,
  is_working_day boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (employee_id, day_of_week)
);

create table if not exists public.employee_leaves (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons(id) on delete cascade,
  employee_id uuid not null references public.employees(id) on delete cascade,
  starts_at timestamptz not null,
  ends_at timestamptz not null check (ends_at > starts_at),
  reason text,
  status text not null default 'approved' check (status in ('pending', 'approved', 'rejected', 'cancelled')),
  approved_by uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.attendance (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons(id) on delete cascade,
  branch_id uuid not null references public.branches(id) on delete cascade,
  employee_id uuid not null references public.employees(id) on delete cascade,
  work_date date not null,
  check_in_at timestamptz,
  check_out_at timestamptz,
  status text not null default 'present' check (status in ('present', 'absent', 'half_day', 'leave', 'holiday')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (employee_id, work_date)
);

-- -----------------------------------------------------------------------------
-- 3. SERVICE CATALOGUE
-- -----------------------------------------------------------------------------
create table if not exists public.service_categories (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons(id) on delete cascade,
  name text not null check (char_length(trim(name)) >= 2),
  description text,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (salon_id, name)
);

create table if not exists public.services (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons(id) on delete cascade,
  category_id uuid references public.service_categories(id) on delete set null,
  name text not null check (char_length(trim(name)) >= 2),
  description text,
  price numeric(12,2) not null check (price >= 0),
  duration_minutes integer not null check (duration_minutes between 5 and 600),
  buffer_minutes integer not null default 0 check (buffer_minutes between 0 and 120),
  commission_pct_override numeric(5,2) check (commission_pct_override is null or (commission_pct_override >= 0 and commission_pct_override <= 100)),
  image_url text,
  is_bookable_online boolean not null default true,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.service_variants (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons(id) on delete cascade,
  service_id uuid not null references public.services(id) on delete cascade,
  name text not null check (char_length(trim(name)) >= 1),
  price numeric(12,2) not null check (price >= 0),
  duration_minutes integer not null check (duration_minutes between 5 and 600),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (service_id, name)
);

create table if not exists public.employee_services (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons(id) on delete cascade,
  employee_id uuid not null references public.employees(id) on delete cascade,
  service_id uuid not null references public.services(id) on delete cascade,
  custom_commission_pct numeric(5,2) check (custom_commission_pct is null or (custom_commission_pct >= 0 and custom_commission_pct <= 100)),
  created_at timestamptz not null default now(),
  unique (employee_id, service_id)
);

-- -----------------------------------------------------------------------------
-- 4. CUSTOMER CRM
-- -----------------------------------------------------------------------------
create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons(id) on delete cascade,
  preferred_branch_id uuid references public.branches(id) on delete set null,
  preferred_employee_id uuid references public.employees(id) on delete set null,
  full_name text not null check (char_length(trim(full_name)) >= 2),
  phone text not null,
  email text,
  birthday date,
  address text,
  preferences text,
  tags text[] not null default '{}',
  marketing_consent boolean not null default false,
  photo_consent boolean not null default false,
  loyalty_points integer not null default 0 check (loyalty_points >= 0),
  wallet_balance numeric(12,2) not null default 0 check (wallet_balance >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (salon_id, phone)
);

create table if not exists public.customer_notes (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons(id) on delete cascade,
  customer_id uuid not null references public.customers(id) on delete cascade,
  author_id uuid references public.users(id) on delete set null,
  note_type text not null default 'general' check (note_type in ('general', 'consultation', 'allergy_preference', 'photo')),
  content text not null,
  media_url text,
  consent_verified boolean not null default false,
  created_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- 5. APPOINTMENTS (database-level double-booking protection)
-- -----------------------------------------------------------------------------
create table if not exists public.appointments (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons(id) on delete cascade,
  branch_id uuid not null references public.branches(id) on delete cascade,
  customer_id uuid not null references public.customers(id) on delete restrict,
  employee_id uuid references public.employees(id) on delete set null,
  source public.booking_source not null default 'staff',
  status public.appointment_status not null default 'booked',
  starts_at timestamptz not null,
  ends_at timestamptz not null check (ends_at > starts_at),
  blocked_until timestamptz not null,
  booked_total numeric(12,2) not null default 0 check (booked_total >= 0),
  notes text,
  cancellation_reason text,
  created_by uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (blocked_until >= ends_at),
  exclude using gist (
    employee_id with =,
    tstzrange(starts_at, blocked_until, '[)') with &&
  ) where (employee_id is not null and status not in ('cancelled', 'no_show'))
);

create table if not exists public.appointment_services (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons(id) on delete cascade,
  appointment_id uuid not null references public.appointments(id) on delete cascade,
  service_id uuid not null references public.services(id) on delete restrict,
  variant_id uuid references public.service_variants(id) on delete set null,
  employee_id uuid references public.employees(id) on delete set null,
  service_name_snapshot text not null,
  price_snapshot numeric(12,2) not null check (price_snapshot >= 0),
  duration_minutes_snapshot integer not null check (duration_minutes_snapshot > 0),
  buffer_minutes_snapshot integer not null default 0 check (buffer_minutes_snapshot >= 0),
  created_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- 6. POS, INVOICES, PAYMENTS & REFUNDS
-- -----------------------------------------------------------------------------
create table if not exists public.invoices (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons(id) on delete cascade,
  branch_id uuid not null references public.branches(id) on delete cascade,
  customer_id uuid references public.customers(id) on delete set null,
  appointment_id uuid references public.appointments(id) on delete set null,
  invoice_number text not null,
  status public.invoice_status not null default 'draft',
  subtotal_amount numeric(12,2) not null default 0 check (subtotal_amount >= 0),
  discount_amount numeric(12,2) not null default 0 check (discount_amount >= 0),
  tax_rate numeric(5,2) not null default 0 check (tax_rate >= 0 and tax_rate <= 100),
  tax_amount numeric(12,2) not null default 0 check (tax_amount >= 0),
  total_amount numeric(12,2) not null default 0 check (total_amount >= 0),
  amount_paid numeric(12,2) not null default 0 check (amount_paid >= 0),
  amount_refunded numeric(12,2) not null default 0 check (amount_refunded >= 0),
  issued_at timestamptz,
  paid_at timestamptz,
  notes text,
  created_by uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (salon_id, invoice_number)
);

create table if not exists public.invoice_items (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons(id) on delete cascade,
  invoice_id uuid not null references public.invoices(id) on delete cascade,
  item_type text not null check (item_type in ('service', 'product', 'membership', 'package', 'other')),
  reference_id uuid,
  employee_id uuid references public.employees(id) on delete set null,
  description text not null,
  quantity numeric(10,2) not null default 1 check (quantity > 0),
  unit_price numeric(12,2) not null check (unit_price >= 0),
  discount_amount numeric(12,2) not null default 0 check (discount_amount >= 0),
  tax_rate numeric(5,2) not null default 0 check (tax_rate >= 0 and tax_rate <= 100),
  line_total numeric(12,2) not null check (line_total >= 0),
  created_at timestamptz not null default now()
);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons(id) on delete cascade,
  branch_id uuid not null references public.branches(id) on delete cascade,
  invoice_id uuid not null references public.invoices(id) on delete restrict,
  method public.payment_method not null,
  status public.payment_status not null default 'succeeded',
  amount numeric(12,2) not null check (amount > 0),
  provider text not null default 'manual',
  provider_reference text,
  idempotency_key text not null,
  paid_at timestamptz not null default now(),
  recorded_by uuid references public.users(id) on delete set null,
  notes text,
  created_at timestamptz not null default now(),
  unique (salon_id, idempotency_key)
);

create table if not exists public.refunds (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons(id) on delete cascade,
  invoice_id uuid not null references public.invoices(id) on delete restrict,
  payment_id uuid references public.payments(id) on delete restrict,
  amount numeric(12,2) not null check (amount > 0),
  reason text not null,
  idempotency_key text not null,
  provider_reference text,
  refunded_at timestamptz not null default now(),
  recorded_by uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (salon_id, idempotency_key)
);

-- -----------------------------------------------------------------------------
-- 7. COMMISSIONS, EXPENSES, INVENTORY, MEMBERSHIPS, NOTIFICATIONS & AUDIT
-- -----------------------------------------------------------------------------
create table if not exists public.commissions (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons(id) on delete cascade,
  employee_id uuid not null references public.employees(id) on delete restrict,
  invoice_id uuid not null references public.invoices(id) on delete restrict,
  invoice_item_id uuid references public.invoice_items(id) on delete set null,
  base_amount numeric(12,2) not null check (base_amount >= 0),
  commission_pct numeric(5,2) not null check (commission_pct >= 0 and commission_pct <= 100),
  commission_amount numeric(12,2) not null check (commission_amount >= 0),
  status text not null default 'accrued' check (status in ('accrued', 'approved', 'paid', 'reversed')),
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.expense_categories (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons(id) on delete cascade,
  name text not null,
  description text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (salon_id, name)
);

create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons(id) on delete cascade,
  branch_id uuid not null references public.branches(id) on delete cascade,
  category_id uuid references public.expense_categories(id) on delete set null,
  title text not null,
  vendor_name text,
  amount numeric(12,2) not null check (amount > 0),
  incurred_on date not null default current_date,
  payment_method public.payment_method not null default 'bank_transfer',
  reference_number text,
  receipt_url text,
  notes text,
  recorded_by uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.product_categories (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons(id) on delete cascade,
  name text not null,
  description text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (salon_id, name)
);

create table if not exists public.suppliers (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons(id) on delete cascade,
  name text not null,
  contact_name text,
  phone text,
  email text,
  address text,
  notes text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons(id) on delete cascade,
  branch_id uuid references public.branches(id) on delete set null,
  category_id uuid references public.product_categories(id) on delete set null,
  supplier_id uuid references public.suppliers(id) on delete set null,
  sku text,
  name text not null,
  unit text not null default 'unit',
  cost_price numeric(12,2) not null default 0 check (cost_price >= 0),
  sale_price numeric(12,2) not null default 0 check (sale_price >= 0),
  current_stock numeric(12,2) not null default 0,
  low_stock_threshold numeric(12,2) not null default 5 check (low_stock_threshold >= 0),
  expiry_date date,
  is_retail boolean not null default true,
  is_consumable boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (salon_id, sku)
);

create table if not exists public.stock_movements (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons(id) on delete cascade,
  branch_id uuid not null references public.branches(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete restrict,
  movement_type public.stock_movement_type not null,
  quantity_delta numeric(12,2) not null check (quantity_delta <> 0),
  unit_cost numeric(12,2) check (unit_cost is null or unit_cost >= 0),
  reason text not null,
  reference_type text,
  reference_id uuid,
  recorded_by uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.membership_plans (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons(id) on delete cascade,
  name text not null,
  description text,
  price numeric(12,2) not null check (price >= 0),
  validity_days integer not null check (validity_days > 0),
  discount_pct numeric(5,2) not null default 0 check (discount_pct >= 0 and discount_pct <= 100),
  included_credits numeric(12,2) not null default 0 check (included_credits >= 0),
  benefits jsonb not null default '{}'::jsonb,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.customer_memberships (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons(id) on delete cascade,
  customer_id uuid not null references public.customers(id) on delete restrict,
  plan_id uuid not null references public.membership_plans(id) on delete restrict,
  status text not null default 'active' check (status in ('active', 'expired', 'cancelled')),
  starts_on date not null default current_date,
  expires_on date not null check (expires_on >= starts_on),
  remaining_credits numeric(12,2) not null default 0 check (remaining_credits >= 0),
  invoice_id uuid references public.invoices(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.customer_wallet_transactions (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons(id) on delete cascade,
  customer_id uuid not null references public.customers(id) on delete restrict,
  tx_type public.wallet_tx_type not null,
  amount numeric(12,2) not null check (amount > 0),
  balance_after numeric(12,2) not null check (balance_after >= 0),
  reference_type text,
  reference_id uuid,
  notes text,
  recorded_by uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons(id) on delete cascade,
  user_id uuid references public.users(id) on delete cascade,
  channel text not null default 'in_app' check (channel in ('in_app', 'email')),
  title text not null,
  body text not null,
  link_path text,
  read_at timestamptz,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.notification_preferences (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  in_app_enabled boolean not null default true,
  email_enabled boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (salon_id, user_id)
);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons(id) on delete cascade,
  actor_user_id uuid references public.users(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  before_state jsonb,
  after_state jsonb,
  created_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- Indexes
-- -----------------------------------------------------------------------------
create index if not exists idx_user_sessions_user on public.user_sessions(user_id) where revoked_at is null;
create index if not exists idx_user_sessions_expires on public.user_sessions(expires_at);
create index if not exists idx_branches_salon on public.branches(salon_id);
create index if not exists idx_salon_members_user on public.salon_members(user_id) where is_active;
create index if not exists idx_salon_members_salon on public.salon_members(salon_id);
create index if not exists idx_employees_salon on public.employees(salon_id, branch_id);
create index if not exists idx_services_salon_cat on public.services(salon_id, category_id);
create index if not exists idx_service_variants_service on public.service_variants(service_id);
create index if not exists idx_customers_salon_phone on public.customers(salon_id, phone);
create index if not exists idx_appointments_salon_starts on public.appointments(salon_id, branch_id, starts_at);
create index if not exists idx_appointments_employee_starts on public.appointments(employee_id, starts_at);
create index if not exists idx_invoices_salon_created on public.invoices(salon_id, created_at desc);
create index if not exists idx_payments_salon_paid on public.payments(salon_id, paid_at desc);
create index if not exists idx_refunds_salon_date on public.refunds(salon_id, refunded_at desc);
create index if not exists idx_expenses_salon_date on public.expenses(salon_id, incurred_on desc);
create index if not exists idx_products_low_stock on public.products(salon_id, current_stock) where is_active;
create index if not exists idx_stock_movements_product on public.stock_movements(product_id, created_at desc);
create index if not exists idx_commissions_employee on public.commissions(salon_id, employee_id, status);
create index if not exists idx_notifications_user on public.notifications(user_id, created_at desc) where read_at is null;
create index if not exists idx_audit_logs_salon_created on public.audit_logs(salon_id, created_at desc);

-- -----------------------------------------------------------------------------
-- Triggers
-- -----------------------------------------------------------------------------
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'users', 'salons', 'branches', 'salon_members', 'business_settings',
    'employees', 'employee_schedules', 'employee_leaves', 'attendance',
    'service_categories', 'services', 'service_variants',
    'customers', 'appointments', 'invoices', 'commissions',
    'expenses', 'suppliers', 'products', 'membership_plans',
    'customer_memberships', 'notification_preferences'
  ] loop
    execute format('drop trigger if exists trg_%I_updated_at on public.%I', tbl, tbl);
    execute format(
      'create trigger trg_%I_updated_at before update on public.%I for each row execute function public.set_updated_at()',
      tbl, tbl
    );
  end loop;
end $$;

drop trigger if exists trg_guard_finalized_invoice on public.invoices;
create trigger trg_guard_finalized_invoice
  before update or delete on public.invoices
  for each row execute function public.guard_finalized_invoice();

drop trigger if exists trg_guard_immutable_payment on public.payments;
create trigger trg_guard_immutable_payment
  before update or delete on public.payments
  for each row execute function public.guard_immutable_payment();
