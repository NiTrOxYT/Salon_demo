export interface ServiceCategory {
  id: string;
  salon_id: string;
  name: string;
  description: string | null;
  sort_order: number;
  is_active: boolean;
}

export interface ServiceVariant {
  id: string;
  salon_id: string;
  service_id: string;
  name: string;
  price: number;
  duration_minutes: number;
  is_active: boolean;
}

export interface ServiceWithRelations {
  id: string;
  salon_id: string;
  category_id: string | null;
  category_name: string | null;
  name: string;
  description: string | null;
  price: number;
  duration_minutes: number;
  buffer_minutes: number;
  commission_pct_override: number | null;
  image_url: string | null;
  is_bookable_online: boolean;
  is_active: boolean;
  variants: ServiceVariant[];
}
