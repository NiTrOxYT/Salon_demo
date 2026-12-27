import type { SalonRole } from "@/config/permissions.config";

export type AppointmentStatus =
  | "booked"
  | "confirmed"
  | "checked_in"
  | "in_service"
  | "completed"
  | "cancelled"
  | "no_show";

export type InvoiceStatus =
  | "draft"
  | "issued"
  | "partially_paid"
  | "paid"
  | "void"
  | "refunded";

export type PaymentMethod =
  | "cash"
  | "upi"
  | "card"
  | "bank_transfer"
  | "wallet"
  | "online";

export type PaymentStatus = "pending" | "succeeded" | "failed" | "cancelled";

export interface SalonRow {
  id: string;
  name: string;
  slug: string;
  legal_name: string | null;
  logo_url: string | null;
  email: string | null;
  phone: string | null;
  website: string | null;
  gstin: string | null;
  currency_code: string;
  timezone: string;
  is_active: boolean;
  is_public_booking_enabled: boolean;
  created_at: string;
  updated_at: string;
}

export interface BranchRow {
  id: string;
  salon_id: string;
  name: string;
  code: string;
  phone: string | null;
  email: string | null;
  address_line1: string | null;
  address_line2: string | null;
  city: string | null;
  state: string | null;
  postal_code: string | null;
  country: string;
  is_primary: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface BusinessSettingsRow {
  id: string;
  salon_id: string;
  tax_enabled: boolean;
  default_tax_rate: number;
  tax_label: string;
  invoice_prefix: string;
  invoice_next_number: number;
  invoice_footer_note: string | null;
  booking_slot_interval_minutes: number;
  default_buffer_minutes: number;
  cancellation_window_hours: number;
  allow_online_payment: boolean;
  brand_primary_color: string;
  public_booking_path: string | null;
  created_at: string;
  updated_at: string;
}

export interface ProfileRow {
  id: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  avatar_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface SalonMemberRow {
  id: string;
  salon_id: string;
  user_id: string;
  default_branch_id: string | null;
  role: SalonRole;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ServiceCategoryRow {
  id: string;
  salon_id: string;
  name: string;
  description: string | null;
  sort_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ServiceVariantRow {
  id: string;
  salon_id: string;
  service_id: string;
  name: string;
  price: number;
  duration_minutes: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ServiceRow {
  id: string;
  salon_id: string;
  category_id: string | null;
  name: string;
  description: string | null;
  price: number;
  duration_minutes: number;
  buffer_minutes: number;
  commission_pct_override: number | null;
  image_url: string | null;
  is_bookable_online: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

/**
 * Subset typed representation used across Phase 1 queries.
 * Regenerate full schema types with `supabase gen types typescript`
 * once a Supabase project is linked.
 */
export interface Database {
  public: {
    Tables: {
      salons: {
        Row: SalonRow;
        Insert: Partial<SalonRow> & { name: string; slug: string };
        Update: Partial<SalonRow>;
      };
      branches: {
        Row: BranchRow;
        Insert: Partial<BranchRow> & { salon_id: string; name: string };
        Update: Partial<BranchRow>;
      };
      business_settings: {
        Row: BusinessSettingsRow;
        Insert: Partial<BusinessSettingsRow> & { salon_id: string };
        Update: Partial<BusinessSettingsRow>;
      };
      profiles: {
        Row: ProfileRow;
        Insert: Partial<ProfileRow> & { id: string };
        Update: Partial<ProfileRow>;
      };
      salon_members: {
        Row: SalonMemberRow;
        Insert: Partial<SalonMemberRow> & {
          salon_id: string;
          user_id: string;
          role: SalonRole;
        };
        Update: Partial<SalonMemberRow>;
      };
      service_categories: {
        Row: ServiceCategoryRow;
        Insert: Partial<ServiceCategoryRow> & { salon_id: string; name: string };
        Update: Partial<ServiceCategoryRow>;
      };
      services: {
        Row: ServiceRow;
        Insert: Partial<ServiceRow> & {
          salon_id: string;
          name: string;
          price: number;
          duration_minutes: number;
        };
        Update: Partial<ServiceRow>;
      };
      service_variants: {
        Row: ServiceVariantRow;
        Insert: Partial<ServiceVariantRow> & {
          salon_id: string;
          service_id: string;
          name: string;
          price: number;
          duration_minutes: number;
        };
        Update: Partial<ServiceVariantRow>;
      };
    };
  };
}
