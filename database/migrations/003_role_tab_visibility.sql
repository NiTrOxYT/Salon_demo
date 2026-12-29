-- =============================================================================
-- AVENIQ SalonOS — Migration 003: Configurable Role Sidebar Tab Visibility
-- =============================================================================
-- Stores per-role visible sidebar tab href overrides as JSONB on
-- business_settings (e.g. {"stylist": ["/my-day", "/booking"]}).
-- Owner always sees all tabs; empty/missing role falls back to RBAC defaults.
-- =============================================================================

alter table public.business_settings
  add column if not exists role_nav_overrides jsonb not null default '{}'::jsonb;
