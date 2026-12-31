import type { AppointmentStatus } from "@/types/database.types";

export type BookingSource = "walk_in" | "phone" | "online" | "staff" | "other";

export type CalendarViewMode = "day" | "week" | "month";

export interface AppointmentServiceItem {
  id: string;
  service_id: string;
  variant_id: string | null;
  service_name_snapshot: string;
  price_snapshot: number;
  duration_minutes_snapshot: number;
  buffer_minutes_snapshot: number;
}

export interface AppointmentRecord {
  id: string;
  salon_id: string;
  branch_id: string;
  customer_id: string;
  customer_name: string;
  customer_phone: string;
  employee_id: string | null;
  employee_name: string | null;
  candidate_employee_ids?: string[];
  source: BookingSource;
  status: AppointmentStatus;
  starts_at: string;
  ends_at: string;
  blocked_until: string;
  booked_total: number;
  notes: string | null;
  cancellation_reason: string | null;
  services: AppointmentServiceItem[];
}

export interface BookableEmployee {
  id: string;
  full_name: string;
  title: string | null;
  phone: string | null;
  is_bookable: boolean;
  is_active: boolean;
}

export interface EmployeeScheduleRule {
  id: string;
  employee_id: string;
  day_of_week: number; // 0 (Sun) - 6 (Sat)
  start_time: string; // HH:MM:SS or HH:MM
  end_time: string;
  break_start_time: string | null;
  break_end_time: string | null;
  is_working_day: boolean;
}

export interface EmployeeLeaveWindow {
  id: string;
  employee_id: string;
  employee_name: string;
  starts_at: string;
  ends_at: string;
  reason: string | null;
  status: string;
}

export interface AvailabilitySlot {
  startsAtIso: string;
  endsAtIso: string;
  blockedUntilIso: string;
  label: string;
  availableEmployeeIds: string[];
}

export interface SelectableService {
  id: string;
  name: string;
  price: number;
  duration_minutes: number;
  buffer_minutes: number;
  category_name: string | null;
}

export interface SelectableCustomer {
  id: string;
  full_name: string;
  phone: string;
}
