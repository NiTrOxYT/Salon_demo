export type CompensationModel =
  | "fixed_salary"
  | "percentage_commission"
  | "salary_plus_commission";

export interface EmployeeProfileRecord {
  id: string;
  user_id: string | null;
  login_email: string | null;
  login_role: string | null;
  login_is_active: boolean;
  last_login_at: string | null;
  employee_code: string | null;
  full_name: string;
  title: string | null;
  phone: string | null;
  email: string | null;
  bio: string | null;
  avatar_url: string | null;
  compensation_model: CompensationModel;
  base_salary: number;
  default_commission_pct: number;
  joined_on: string | null;
  is_bookable: boolean;
  is_active: boolean;
  completed_appointments: number;
  booked_revenue: number;
  accrued_commission: number;
  paid_commission: number;
}

export interface CommissionLedgerItem {
  id: string;
  employee_id: string;
  employee_name: string;
  invoice_id: string;
  invoice_number: string;
  base_amount: number;
  commission_pct: number;
  commission_amount: number;
  status: "accrued" | "approved" | "paid" | "reversed";
  paid_at: string | null;
  created_at: string;
}

export interface AttendanceRecord {
  id: string;
  employee_id: string;
  employee_name: string;
  work_date: string;
  check_in_at: string | null;
  check_out_at: string | null;
  status: "present" | "absent" | "half_day" | "leave" | "holiday";
  notes: string | null;
}
