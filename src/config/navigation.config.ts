import type { Permission, SalonRole } from "@/config/permissions.config";
import { hasPermission } from "@/lib/permissions/check-permission";

export type NavIconKey =
  | "layout-dashboard"
  | "sparkles"
  | "settings"
  | "calendar"
  | "users"
  | "receipt"
  | "user-cog"
  | "package"
  | "wallet"
  | "crown"
  | "bar-chart-3"
  | "globe"
  | "bell"
  | "database";

export interface NavItem {
  label: string;
  href: string;
  icon: NavIconKey;
  permission?: Permission;
  phase: 1 | 2 | 3 | 4 | 5;
  implemented: boolean;
}

export const ACTIVE_NAV_ITEMS: NavItem[] = [
  {
    label: "Dashboard",
    href: "/dashboard",
    icon: "layout-dashboard",
    permission: "dashboard:view",
    phase: 1,
    implemented: true,
  },
  {
    label: "My Day",
    href: "/my-day",
    icon: "calendar",
    phase: 2,
    implemented: true,
  },
  {
    label: "Appointments",
    href: "/appointments",
    icon: "calendar",
    permission: "appointments:view_all",
    phase: 2,
    implemented: true,
  },
  {
    label: "Customers",
    href: "/customers",
    icon: "users",
    permission: "customers:view",
    phase: 2,
    implemented: true,
  },
  {
    label: "POS & Billing",
    href: "/billing",
    icon: "receipt",
    permission: "billing:view",
    phase: 3,
    implemented: true,
  },
  {
    label: "Employees",
    href: "/employees",
    icon: "user-cog",
    permission: "employees:view",
    phase: 3,
    implemented: true,
  },
  {
    label: "Inventory",
    href: "/inventory",
    icon: "package",
    permission: "inventory:view",
    phase: 4,
    implemented: true,
  },
  {
    label: "Expenses",
    href: "/expenses",
    icon: "wallet",
    permission: "expenses:view",
    phase: 4,
    implemented: true,
  },
  {
    label: "Reports",
    href: "/reports",
    icon: "bar-chart-3",
    permission: "reports:view",
    phase: 4,
    implemented: true,
  },
  {
    label: "Memberships",
    href: "/memberships",
    icon: "crown",
    permission: "memberships:view",
    phase: 5,
    implemented: true,
  },
  {
    label: "Notifications",
    href: "/notifications",
    icon: "bell",
    phase: 5,
    implemented: true,
  },
  {
    label: "Public Booking",
    href: "/booking",
    icon: "globe",
    phase: 5,
    implemented: true,
  },
  {
    label: "Services",
    href: "/services",
    icon: "sparkles",
    permission: "services:view",
    phase: 1,
    implemented: true,
  },
  {
    label: "Backup",
    href: "/backup",
    icon: "database",
    permission: "settings:manage",
    phase: 5,
    implemented: true,
  },
  {
    label: "Salon Settings",
    href: "/settings",
    icon: "settings",
    permission: "settings:view",
    phase: 1,
    implemented: true,
  },
];

export const UPCOMING_NAV_ITEMS: NavItem[] = [];

export const CONFIGURABLE_NAV_ROLES: readonly Exclude<SalonRole, "owner">[] = [
  "stylist",
  "receptionist",
  "admin",
  "accountant",
  "inventory_manager",
];

export type RoleNavOverrides = Partial<Record<SalonRole, string[]>>;

export function getDefaultNavHrefsForRole(role: SalonRole): string[] {
  return ACTIVE_NAV_ITEMS.filter(
    (item) => !item.permission || hasPermission(role, item.permission),
  ).map((item) => item.href);
}

/**
 * Resolves visible sidebar items for a role, applying owner-configured overrides.
 * Owner always retains full navigation access so they can never lock themselves out.
 */
export function getVisibleNavItems(
  role: SalonRole,
  overrides?: RoleNavOverrides | null,
): NavItem[] {
  if (role === "owner") {
    return ACTIVE_NAV_ITEMS;
  }
  const roleOverride = overrides?.[role];
  if (Array.isArray(roleOverride)) {
    const allowed = new Set(roleOverride);
    return ACTIVE_NAV_ITEMS.filter((item) => allowed.has(item.href));
  }
  return ACTIVE_NAV_ITEMS.filter(
    (item) => !item.permission || hasPermission(role, item.permission),
  );
}
