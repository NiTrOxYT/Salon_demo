export type CustomerSegment = "new" | "frequent" | "inactive" | "regular";

export interface CustomerDirectoryItem {
  id: string;
  salon_id: string;
  full_name: string;
  phone: string;
  email: string | null;
  birthday: string | null;
  address: string | null;
  preferences: string | null;
  preferred_employee_id: string | null;
  preferred_employee_name: string | null;
  tags: string[];
  marketing_consent: boolean;
  photo_consent: boolean;
  loyalty_points: number;
  visit_count: number;
  total_spent: number;
  last_visit_at: string | null;
  segment: CustomerSegment;
  created_at: string;
}

export interface CustomerNoteItem {
  id: string;
  note_type: "general" | "consultation" | "allergy_preference" | "photo";
  content: string;
  consent_verified: boolean;
  author_name: string | null;
  created_at: string;
}

export interface CustomerProfileData {
  customer: CustomerDirectoryItem;
  averageSpend: number;
  appointments: Array<{
    id: string;
    starts_at: string;
    status: string;
    booked_total: number;
    employee_name: string | null;
    services: string[];
  }>;
  invoices: Array<{
    id: string;
    invoice_number: string;
    status: string;
    total_amount: number;
    amount_paid: number;
    created_at: string;
  }>;
  previousServices: Array<{
    service_name: string;
    count: number;
    last_used_at: string;
  }>;
  notes: CustomerNoteItem[];
}
