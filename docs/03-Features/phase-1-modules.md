# Phase 1 Feature Documentation

## 1. Owner Dashboard (`/dashboard`)
- Displays live database totals for the selected date range (`today`, `yesterday`, `7d`, `30d`, `this_month`, `last_month`, `custom`).
- Strictly separates **booked revenue**, **invoiced revenue**, **collected revenue**, **refunds**, **outstanding balances**, **expenses**, and **operating profit**.
- Formula: `Operating Profit = Collected Payments (succeeded) − Refunds − Expenses`.
- Shows clean empty states when a salon has no appointments, payments, or inventory products yet.

## 2. Service Catalogue (`/services`)
- Supports categories, services, pricing variants (e.g., hair length or stylist tier), duration, buffer time, optional commission override, online-booking visibility, and active/inactive pause toggles.
- Accessible responsive table converts to readable stacked cards on narrow screens.
- Owners and Admins can edit; other roles have read-only access.

## 3. Salon Settings (`/settings`)
- Lets each salon manage its own display name, legal name, logo URL, contact details, GSTIN, currency, timezone, primary branch address, GST/tax settings, invoice prefix/footer, and booking slot defaults.
- Keeps tenant branding completely separate from AVENIQ SalonOS platform branding.
