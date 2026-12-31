"use client";

import { useEffect, useState } from "react";
import { Menu } from "lucide-react";
import { Sidebar } from "@/components/layout/Sidebar";
import { NotificationPrompt } from "@/components/layout/NotificationPrompt";
import type { AuthenticatedSession } from "@/types/common.types";

interface DashboardShellProps {
  session: AuthenticatedSession;
  children: React.ReactNode;
}

export function DashboardShell({ session, children }: DashboardShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMobileMenuOpen(false);
      }
    }
    if (mobileMenuOpen) {
      window.addEventListener("keydown", handleKeyDown);
      return () => window.removeEventListener("keydown", handleKeyDown);
    }
  }, [mobileMenuOpen]);

  return (
    <div className="min-h-dvh bg-[var(--color-alabaster)] overflow-x-clip">
      <Sidebar
        salonName={session.salonName}
        branchName={session.branchName}
        userName={session.fullName}
        role={session.role}
        roleNavOverrides={session.roleNavOverrides}
        isOpen={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
      />

      {/* Mobile Topbar — solid obsidian, zero backdrop-blur for smooth Android scroll */}
      <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-warm-white/10 bg-[var(--color-obsidian-espresso)] px-4 lg:hidden">
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          aria-label="Open navigation menu"
          aria-expanded={mobileMenuOpen}
          className="inline-flex h-9 w-9 items-center justify-center rounded-[var(--radius-control)] border border-warm-white/18 text-warm-white hover:bg-warm-white/10 cursor-pointer"
        >
          <Menu className="h-4 w-4" aria-hidden="true" />
        </button>
        <p className="truncate font-display text-[15px] font-bold tracking-[-0.02em] text-warm-white">
          {session.salonName}
        </p>
        <div className="w-9" aria-hidden="true" />
      </header>

      {/* Main Content Area */}
      <main className="lg:pl-64 min-w-0">
        <div className="mx-auto max-w-[1380px] px-4 py-6 sm:px-6 lg:px-10 lg:py-9">
          <NotificationPrompt />
          {children}
        </div>
      </main>
    </div>
  );
}
