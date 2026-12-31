import type {
  InvoiceStatus,
  PaymentMethod,
  PaymentStatus,
} from "@/types/database.types";

export interface InvoiceItemRecord {
  id: string;
  item_type: "service" | "product" | "membership" | "package" | "other";
  reference_id: string | null;
  employee_id: string | null;
  employee_name: string | null;
  description: string;
  quantity: number;
  unit_price: number;
  discount_amount: number;
  tax_rate: number;
  line_total: number;
}

export interface PaymentRecord {
  id: string;
  method: PaymentMethod;
  status: PaymentStatus;
  amount: number;
  provider: string;
  provider_reference: string | null;
  paid_at: string;
  notes: string | null;
}

export interface RefundRecord {
  id: string;
  payment_id: string | null;
  amount: number;
  reason: string;
  refunded_at: string;
}

export interface InvoiceSummary {
  id: string;
  invoice_number: string;
  status: InvoiceStatus;
  customer_id: string | null;
  customer_name: string | null;
  appointment_id: string | null;
  subtotal_amount: number;
  discount_amount: number;
  tax_rate: number;
  tax_amount: number;
  total_amount: number;
  amount_paid: number;
  amount_refunded: number;
  issued_at: string | null;
  paid_at: string | null;
  created_at: string;
}

export interface InvoiceDetail extends InvoiceSummary {
  notes: string | null;
  customer_phone: string | null;
  customer_email: string | null;
  items: InvoiceItemRecord[];
  payments: PaymentRecord[];
  refunds: RefundRecord[];
  salon: {
    name: string;
    legal_name: string | null;
    email: string | null;
    phone: string | null;
    gstin: string | null;
    currency_code: string;
    address: string | null;
    tax_label: string;
    footer_note: string | null;
  };
}

export interface BillableAppointment {
  id: string;
  starts_at: string;
  status: "checked_in" | "in_service" | "completed";
  customer_id: string | null;
  customer_name: string;
  employee_id: string | null;
  employee_name: string | null;
  booked_total: number;
  services: Array<{
    service_id: string;
    service_name: string;
    price: number;
    employee_id: string | null;
  }>;
}

export interface BillingDefaults {
  tax_enabled: boolean;
  default_tax_rate: number;
  tax_label: string;
  invoice_prefix: string;
  invoice_footer_note: string | null;
}
