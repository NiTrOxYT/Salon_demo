export type StockMovementType =
  | "purchase"
  | "retail_sale"
  | "service_consumption"
  | "adjustment_in"
  | "adjustment_out"
  | "expired"
  | "return_in"
  | "return_out";

export interface ProductCategory {
  id: string;
  name: string;
  description: string | null;
}

export interface SupplierRecord {
  id: string;
  name: string;
  contact_name: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  is_active: boolean;
}

export interface ProductRecord {
  id: string;
  category_id: string | null;
  category_name: string | null;
  supplier_id: string | null;
  supplier_name: string | null;
  sku: string | null;
  name: string;
  unit: string;
  cost_price: number;
  sale_price: number;
  current_stock: number;
  low_stock_threshold: number;
  expiry_date: string | null;
  is_retail: boolean;
  is_consumable: boolean;
  is_active: boolean;
}

export interface StockMovementRecord {
  id: string;
  product_id: string;
  product_name: string;
  movement_type: StockMovementType;
  quantity_delta: number;
  unit_cost: number | null;
  reason: string;
  created_at: string;
}
