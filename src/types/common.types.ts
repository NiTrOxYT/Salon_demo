import type { SalonRole } from "@/config/permissions.config";
import type { RoleNavOverrides } from "@/config/navigation.config";

export interface AuthenticatedSession {
  userId: string;
  email: string | null;
  fullName: string;
  salonId: string;
  salonName: string;
  salonSlug: string;
  salonLogoUrl: string | null;
  currencyCode: string;
  timezone: string;
  branchId: string | null;
  branchName: string | null;
  role: SalonRole;
  roleNavOverrides: RoleNavOverrides;
}

export interface ActionResult<T = void> {
  success: boolean;
  data?: T;
  error?: string;
  fieldErrors?: Record<string, string[]>;
}
