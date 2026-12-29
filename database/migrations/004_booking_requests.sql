-- =============================================================================
-- AVENIQ SalonOS — Migration 004: Booking Request Pool & Candidate Stylists
-- =============================================================================
-- Stores all stylists eligible to accept a pending online booking request.
-- For a specific stylist booking: candidate_employee_ids = ARRAY[stylist_id],
--   employee_id = stylist_id, status = 'booked'.
-- For an "any available" booking: candidate_employee_ids = all open stylists
--   in that slot, employee_id = NULL, status = 'booked'. First to accept claims
--   it atomically via SELECT ... FOR UPDATE.
-- =============================================================================

alter table public.appointments
  add column if not exists candidate_employee_ids uuid[] not null default '{}';

create index if not exists idx_appointments_open_requests
  on public.appointments using gin (candidate_employee_ids)
  where employee_id is null and status = 'booked';
