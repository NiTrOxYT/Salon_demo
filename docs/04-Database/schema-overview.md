# Database Schema Overview

All tables live in PostgreSQL (`public` schema), use UUID primary keys, `created_at` / `updated_at` timestamps, and strict `salon_id` tenant ownership.

| Domain | Tables |
| :--- | :--- |
| **Tenancy & Settings** | `salons`, `branches`, `profiles`, `salon_members`, `business_settings` |
| **Team & Attendance** | `employees`, `employee_schedules`, `employee_leaves`, `attendance`, `commissions` |
| **Services** | `service_categories`, `services`, `service_variants`, `employee_services` |
| **Customers** | `customers`, `customer_notes` |
| **Appointments** | `appointments` *(with `btree_gist` no-double-book exclusion)*, `appointment_services` |
| **Billing & Finance** | `invoices`, `invoice_items`, `payments`, `refunds`, `expense_categories`, `expenses` |
| **Inventory** | `product_categories`, `suppliers`, `products`, `stock_movements` |
| **Memberships & Loyalty** | `membership_plans`, `customer_memberships`, `customer_wallet_transactions` |
| **Notifications & Audit** | `notifications` *(in_app / email only)*, `notification_preferences`, `audit_logs` |

## Key Integrity Safeguards
- **Double-booking prevention:** PostgreSQL `EXCLUDE USING gist` constraint on `(employee_id, tstzrange(starts_at, blocked_until, '[)'))` ignoring `cancelled` and `no_show`.
- **Immutable payments:** Trigger `trg_guard_immutable_payment` blocks changing amounts/methods or deleting succeeded payments.
- **Immutable paid invoices:** Trigger `trg_guard_finalized_invoice` blocks altering financial totals on paid or refunded invoices.
- **Duplicate payment protection:** Unique `(salon_id, idempotency_key)` constraint on `payments` and `refunds`.
