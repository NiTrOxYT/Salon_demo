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
  getVisibleNavItems,
  type NavIconKey,
  type RoleNavOverrides,
} from "@/config/navigation.config";
import { ROLE_LABELS, type SalonRole } from "@/config/permissions.config";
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
  roleNavOverrides?: RoleNavOverrides;
  isOpen?: boolean;
  onClose?: () => void;
}

export function Sidebar({
  salonName,
  branchName,
  userName,
  role,
  roleNavOverrides,
  isOpen = false,
  onClose,
}: SidebarProps) {
  const pathname = usePathname();

  const visibleActiveItems = getVisibleNavItems(role, roleNavOverrides);

  const navContent = (
    <div className="flex h-full flex-col bg-[var(--color-obsidian-espresso)] text-warm-white border-r border-warm-white/10">
      {/* Brand Header */}
      <div className="flex items-center justify-between px-5 py-5 border-b border-warm-white/10">
        <BrandMark tone="light" />
        {onClose ? (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation menu"
            className="rounded-[8px] p-1.5 text-soft-oat/70 hover:bg-warm-white/10 hover:text-warm-white lg:hidden cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        ) : null}
      </div>

      {/* Tenant Salon Context — flat hairline, no nested white card */}
      <div className="px-5 py-3.5 border-b border-warm-white/10">
        <p className="text-[11px] font-medium text-soft-oat/50">
          Active studio
        </p>
        <p className="mt-0.5 truncate font-display text-[14.5px] font-semibold tracking-[-0.015em] text-warm-white">
          {salonName}
        </p>
        {branchName ? (
          <p className="truncate text-[11.5px] text-soft-oat/55">{branchName}</p>
        ) : null}
      </div>

      {/* Primary Navigation */}
      <nav aria-label="Primary" className="flex-1 overflow-y-auto px-3 py-4">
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
                    "relative flex items-center gap-3 rounded-[var(--radius-control)] px-3 py-2 text-[13.5px] font-medium transition-[background-color,color] duration-150 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--color-signal-terracotta)]",
                    isActive
                      ? "bg-warm-white/10 text-warm-white"
                      : "text-soft-oat/68 hover:bg-warm-white/6 hover:text-warm-white",
                  )}
                >
                  {isActive ? (
                    <span
                      aria-hidden="true"
                      className="absolute left-0 top-2 bottom-2 w-[3px] rounded-full bg-[var(--color-signal-terracotta)]"
                    />
                  ) : null}
                  <Icon
                    className={cn(
                      "h-4 w-4 shrink-0",
                      isActive
                        ? "text-[var(--color-signal-terracotta)]"
                        : "text-soft-oat/55",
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
      <div className="border-t border-warm-white/10 px-4 py-3.5">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-[13px] font-semibold text-warm-white">
              {userName}
            </p>
            <p className="truncate text-[11.5px] text-[var(--color-signal-terracotta)] font-medium">
              {ROLE_LABELS[role]}
            </p>
          </div>
          <form action={signOutAction}>
            <button
              type="submit"
              title="Sign out"
              aria-label="Sign out"
              className="flex h-9 w-9 items-center justify-center rounded-[var(--radius-control)] border border-warm-white/14 text-soft-oat/70 hover:bg-warm-white/10 hover:text-warm-white transition-colors cursor-pointer"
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
            className="fixed inset-0 bg-[#0E0B09]/60"
            onClick={onClose}
            aria-hidden="true"
          />
          <aside className="fixed inset-y-0 left-0 w-72 max-w-[85vw] shadow-[var(--shadow-elevated)] bg-[var(--color-obsidian-espresso)]">
            {navContent}
          </aside>
        </div>
      ) : null}
    </>
  );
}
