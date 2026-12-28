"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Bell,
  Calendar,
  Crown,
  Globe,
  LayoutDashboard,
  LogOut,
  Package,
  Receipt,
  Settings,
  Sparkles,
  UserCog,
  Users,
  Wallet,
  X,
} from "lucide-react";
import {
  ACTIVE_NAV_ITEMS,
  type NavIconKey,
} from "@/config/navigation.config";
import { ROLE_LABELS, type SalonRole } from "@/config/permissions.config";
import { hasPermission } from "@/lib/permissions/check-permission";
import { signOutAction } from "@/lib/auth/auth.actions";
import { cn } from "@/lib/utils/cn";
import { BrandMark } from "@/components/shared/BrandMark";

const ICON_MAP: Record<NavIconKey, React.ComponentType<{ className?: string }>> = {
  "layout-dashboard": LayoutDashboard,
  sparkles: Sparkles,
  settings: Settings,
  calendar: Calendar,
  users: Users,
  receipt: Receipt,
  "user-cog": UserCog,
  package: Package,
  wallet: Wallet,
  crown: Crown,
  "bar-chart-3": BarChart3,
  globe: Globe,
  bell: Bell,
};

interface SidebarProps {
  salonName: string;
  branchName: string | null;
  userName: string;
  role: SalonRole;
  isOpen?: boolean;
  onClose?: () => void;
}

export function Sidebar({
  salonName,
  branchName,
  userName,
  role,
  isOpen = false,
  onClose,
}: SidebarProps) {
  const pathname = usePathname();

  const visibleActiveItems = ACTIVE_NAV_ITEMS.filter(
    (item) => !item.permission || hasPermission(role, item.permission),
  );

  const navContent = (
    <div className="flex h-full flex-col bg-soft-oat/65 border-r border-border">
      {/* Product Brand Header */}
      <div className="flex items-center justify-between px-4 py-4 border-b border-border/80">
        <BrandMark />
        {onClose ? (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation menu"
            className="rounded-[8px] p-1.5 text-muted-coffee hover:bg-soft-oat hover:text-deep-espresso lg:hidden cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        ) : null}
      </div>

      {/* Tenant Salon Identity (distinct from AVENIQ SaaS brand) */}
      <div className="mx-3 mt-3 rounded-[var(--radius-inner)] border border-border bg-warm-white px-3.5 py-2.5">
        <p className="text-[11px] font-medium text-muted-coffee">
          Active salon
        </p>
        <p className="mt-0.5 truncate text-sm font-semibold text-deep-espresso">
          {salonName}
        </p>
        {branchName ? (
          <p className="truncate text-[11px] text-muted-coffee">{branchName}</p>
        ) : null}
      </div>

      {/* Primary Navigation */}
      <nav
        aria-label="Primary"
        className="flex-1 overflow-y-auto px-3 py-4"
      >
        <p className="mb-2 px-2.5 text-[11px] font-medium text-muted-coffee">
          Workspace
        </p>
        <ul className="space-y-0.5">
          {visibleActiveItems.map((item) => {
            const Icon = ICON_MAP[item.icon];
            const isActive =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  onClick={onClose}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "relative flex items-center gap-2.5 rounded-[var(--radius-control)] px-2.5 py-2 text-[13.5px] font-medium transition-[background-color,border-color,color] duration-150",
                    isActive
                      ? "bg-warm-white text-deep-espresso border border-border"
                      : "text-muted-coffee hover:bg-warm-white/65 hover:text-deep-espresso border border-transparent",
                  )}
                >
                  {isActive ? (
                    <span
                      aria-hidden="true"
                      className="absolute left-0 top-2 bottom-2 w-[3px] rounded-full bg-caramel"
                    />
                  ) : null}
                  <Icon
                    className={cn(
                      "h-4 w-4 shrink-0",
                      isActive ? "text-caramel" : "text-muted-coffee",
                    )}
                    aria-hidden="true"
                  />
                  <span className="truncate">{item.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* Signed-in User Footer */}
      <div className="border-t border-border/80 p-3">
        <div className="flex items-center justify-between gap-2 rounded-[var(--radius-inner)] bg-warm-white border border-border px-3 py-2.5">
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-deep-espresso">
              {userName}
            </p>
            <p className="truncate text-[11px] text-caramel font-medium">
              {ROLE_LABELS[role]}
            </p>
          </div>
          <form action={signOutAction}>
            <button
              type="submit"
              title="Sign out"
              aria-label="Sign out"
              className="flex h-8 w-8 items-center justify-center rounded-[8px] text-muted-coffee hover:bg-soft-oat hover:text-deep-espresso transition-colors cursor-pointer"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-64">
        {navContent}
      </aside>

      {isOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-deep-espresso/32 backdrop-blur-[2px]"
            onClick={onClose}
            aria-hidden="true"
          />
          <aside className="fixed inset-y-0 left-0 w-72 max-w-[85vw] shadow-[var(--shadow-elevated)] bg-ivory">
            {navContent}
          </aside>
        </div>
      ) : null}
    </>
  );
}
