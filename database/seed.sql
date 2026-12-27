-- =============================================================================
-- AVENIQ SalonOS — Initial / Development Seed Data
-- =============================================================================
-- Seeds ONE sample boutique salon tenant ("Atelier Aura Salon & Spa"),
-- clearly separate from the AVENIQ company/product brand.
-- Idempotent (safe to re-run).
-- =============================================================================

insert into public.salons (
  id, name, slug, legal_name, email, phone, currency_code, timezone, is_active, is_public_booking_enabled
) values (
  '11111111-1111-4111-8111-111111111111',
  'Atelier Aura Salon & Spa',
  'atelier-aura',
  'Atelier Aura Studio LLP',
  'concierge@atelieraura.example',
  '+91 98000 00001',
  'INR',
  'Asia/Kolkata',
  true,
  true
) on conflict (id) do nothing;

insert into public.branches (
  id, salon_id, name, code, phone, email, address_line1, city, state, postal_code, country, is_primary, is_active
) values (
  '22222222-2222-4222-8222-222222222222',
  '11111111-1111-4111-8111-111111111111',
  'Flagship Studio',
  'MAIN',
  '+91 98000 00001',
  'concierge@atelieraura.example',
  '14 Park Street, Indiranagar',
  'Bengaluru',
  'Karnataka',
  '560038',
  'IN',
  true,
  true
) on conflict (id) do nothing;

insert into public.business_settings (
  salon_id, tax_enabled, default_tax_rate, tax_label, invoice_prefix, invoice_next_number,
  invoice_footer_note, booking_slot_interval_minutes, default_buffer_minutes, public_booking_path
) values (
  '11111111-1111-4111-8111-111111111111',
  true,
  18.00,
  'GST',
  'AA-INV',
  1001,
  'Thank you for visiting Atelier Aura Salon & Spa.',
  15,
  10,
  'atelier-aura'
) on conflict (salon_id) do nothing;

insert into public.service_categories (id, salon_id, name, description, sort_order) values
  ('31111111-1111-4111-8111-111111111111', '11111111-1111-4111-8111-111111111111', 'Hair', 'Precision cuts, styling, color, and scalp rituals', 1),
  ('32222222-2222-4222-8222-222222222222', '11111111-1111-4111-8111-111111111111', 'Facial', 'Targeted clinical and botanical facial treatments', 2),
  ('33333333-3333-4333-8333-333333333333', '11111111-1111-4111-8111-111111111111', 'Grooming', 'Bespoke beard sculpting and classic grooming', 3),
  ('34444444-4444-4444-8444-444444444444', '11111111-1111-4111-8111-111111111111', 'Spa', 'Restorative body rituals and aromatherapy', 4),
  ('35555555-5555-4555-8555-555555555555', '11111111-1111-4111-8111-111111111111', 'Nail Care', 'Manicures, pedicures, and nail artistry', 5)
on conflict (id) do nothing;

insert into public.services (
  id, salon_id, category_id, name, description, price, duration_minutes, buffer_minutes, is_bookable_online, is_active
) values
  (
    '41111111-1111-4111-8111-111111111111',
    '11111111-1111-4111-8111-111111111111',
    '31111111-1111-4111-8111-111111111111',
    'Signature Haircut & Blowdry',
    'Consultation, relaxing scalp wash, tailored precision cut, and studio finish.',
    1800.00, 60, 10, true, true
  ),
  (
    '42222222-2222-4222-8222-222222222222',
    '11111111-1111-4111-8111-111111111111',
    '31111111-1111-4111-8111-111111111111',
    'Botanical Keratin Ritual',
    'Smoothing treatment infused with plant proteins for frizz-free luminosity.',
    6500.00, 150, 15, true, true
  ),
  (
    '43333333-3333-4333-8333-333333333333',
    '11111111-1111-4111-8111-111111111111',
    '32222222-2222-4222-8222-222222222222',
    'Hydra-Glow Signature Facial',
    'Deep exfoliation, hydration infusion, and lymphatic sculpting massage.',
    3200.00, 75, 15, true, true
  ),
  (
    '44444444-4444-4444-8444-444444444444',
    '11111111-1111-4111-8111-111111111111',
    '33333333-3333-4333-8333-333333333333',
    'Classic Beard Sculpt',
    'Hot towel ritual, tailored blade detailing, and soothing balm finish.',
    850.00, 30, 5, true, true
  ),
  (
    '45555555-5555-4555-8555-555555555555',
    '11111111-1111-4111-8111-111111111111',
    '34444444-4444-4444-8444-444444444444',
    'Aromatherapy Scalp & Shoulder Therapy',
    'Warm essential oil massage to relieve tension and restore balance.',
    1900.00, 45, 10, true, true
  ),
  (
    '46666666-6666-4666-8666-666666666666',
    '11111111-1111-4111-8111-111111111111',
    '35555555-5555-4555-8555-555555555555',
    'Velvet Spa Manicure',
    'Cuticle refinement, exfoliating sugar scrub, mask, and gel polish.',
    1400.00, 45, 10, true, true
  )
on conflict (id) do nothing;

insert into public.service_variants (salon_id, service_id, name, price, duration_minutes) values
  ('11111111-1111-4111-8111-111111111111', '41111111-1111-4111-8111-111111111111', 'Senior Stylist', 1800.00, 60),
  ('11111111-1111-4111-8111-111111111111', '41111111-1111-4111-8111-111111111111', 'Creative Director', 2600.00, 75),
  ('11111111-1111-4111-8111-111111111111', '42222222-2222-4222-8222-222222222222', 'Shoulder Length', 6500.00, 150),
  ('11111111-1111-4111-8111-111111111111', '42222222-2222-4222-8222-222222222222', 'Long Hair', 8500.00, 180)
on conflict (service_id, name) do nothing;

insert into public.expense_categories (salon_id, name, description) values
  ('11111111-1111-4111-8111-111111111111', 'Rent', 'Monthly studio lease and maintenance charges'),
  ('11111111-1111-4111-8111-111111111111', 'Electricity', 'Power and utility bills'),
  ('11111111-1111-4111-8111-111111111111', 'Salaries', 'Staff fixed payroll and advances'),
  ('11111111-1111-4111-8111-111111111111', 'Product Purchases', 'Retail and backbar inventory purchases'),
  ('11111111-1111-4111-8111-111111111111', 'Maintenance', 'Equipment servicing and studio upkeep'),
  ('11111111-1111-4111-8111-111111111111', 'Marketing', 'Promotions, photography, and local campaigns'),
  ('11111111-1111-4111-8111-111111111111', 'Other', 'Miscellaneous operating expenses')
on conflict (salon_id, name) do nothing;

-- Sample Stylists (Phase 2 — Appointments & Availability)
insert into public.employees (
  id, salon_id, branch_id, employee_code, full_name, title, phone, is_bookable, is_active
) values
  (
    '51111111-1111-4111-8111-111111111111',
    '11111111-1111-4111-8111-111111111111',
    '22222222-2222-4222-8222-222222222222',
    'EMP-001',
    'Ananya Sen',
    'Creative Director',
    '+91 98000 10001',
    true,
    true
  ),
  (
    '52222222-2222-4222-8222-222222222222',
    '11111111-1111-4111-8111-111111111111',
    '22222222-2222-4222-8222-222222222222',
    'EMP-002',
    'Rohan Mehta',
    'Senior Stylist',
    '+91 98000 10002',
    true,
    true
  )
on conflict (id) do nothing;

-- Weekly schedules for both stylists (Mon off, 10:00-19:30 with 13:30-14:00 break)
insert into public.employee_schedules (
  salon_id, branch_id, employee_id, day_of_week, start_time, end_time, break_start_time, break_end_time, is_working_day
)
select
  '11111111-1111-4111-8111-111111111111',
  '22222222-2222-4222-8222-222222222222',
  e.id,
  d.day_of_week,
  '10:00'::time,
  '19:30'::time,
  '13:30'::time,
  '14:00'::time,
  (d.day_of_week <> 1)
from (values ('51111111-1111-4111-8111-111111111111'::uuid), ('52222222-2222-4222-8222-222222222222'::uuid)) as e(id)
cross join generate_series(0, 6) as d(day_of_week)
on conflict (employee_id, day_of_week) do nothing;

-- Sample Customers (Phase 2 — CRM)
insert into public.customers (
  id, salon_id, preferred_branch_id, preferred_employee_id, full_name, phone, email, preferences, tags, marketing_consent
) values
  (
    '61111111-1111-4111-8111-111111111111',
    '11111111-1111-4111-8111-111111111111',
    '22222222-2222-4222-8222-222222222222',
    '51111111-1111-4111-8111-111111111111',
    'Priya Nair',
    '+91 98111 00001',
    'priya.nair@example.com',
    'Prefers warm herbal tea and quiet morning slots.',
    array['VIP', 'Hair Care'],
    true
  ),
  (
    '62222222-2222-4222-8222-222222222222',
    '11111111-1111-4111-8111-111111111111',
    '22222222-2222-4222-8222-222222222222',
    '52222222-2222-4222-8222-222222222222',
    'Arjun Verma',
    '+91 98111 00002',
    'arjun.verma@example.com',
    'Short taper cut every 4 weeks.',
    array['Grooming'],
    false
  ),
  (
    '63333333-3333-4333-8333-333333333333',
    '11111111-1111-4111-8111-111111111111',
    '22222222-2222-4222-8222-222222222222',
    null,
    'Kavya Sharma',
    '+91 98111 00003',
    'kavya.sharma@example.com',
    'Sensitive skin — fragrance-free facial products only.',
    array['Facial', 'New'],
    true
  )
on conflict (salon_id, phone) do nothing;
