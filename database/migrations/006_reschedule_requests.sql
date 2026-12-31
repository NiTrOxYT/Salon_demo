-- Customer-initiated reschedule requests pending admin or assigned stylist approval
CREATE TABLE IF NOT EXISTS public.appointment_reschedule_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  salon_id uuid NOT NULL REFERENCES public.salons(id) ON DELETE CASCADE,
  appointment_id uuid NOT NULL REFERENCES public.appointments(id) ON DELETE CASCADE,
  customer_id uuid NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  employee_id uuid REFERENCES public.employees(id) ON DELETE SET NULL,
  requested_starts_at timestamptz NOT NULL,
  requested_ends_at timestamptz NOT NULL,
  requested_blocked_until timestamptz NOT NULL,
  reason text,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'declined', 'cancelled')),
  decided_by_user_id uuid REFERENCES public.users(id) ON DELETE SET NULL,
  decided_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_pending_reschedule
  ON public.appointment_reschedule_requests(appointment_id)
  WHERE status = 'pending';

CREATE INDEX IF NOT EXISTS idx_reschedule_requests_salon_pending
  ON public.appointment_reschedule_requests(salon_id, status, created_at DESC);
