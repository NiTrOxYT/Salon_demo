"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Menu } from "lucide-react";
import { Sidebar } from "@/components/layout/Sidebar";
import { BrandMark } from "@/components/shared/BrandMark";
import { WorkspaceMotion } from "@/components/motion/MotionPrimitives";
import type { AuthenticatedSession } from "@/types/common.types";

interface DashboardShellProps {
  session: AuthenticatedSession;
  children: React.ReactNode;
}

export function DashboardShell({ session, children }: DashboardShellProps) {
  const pathname = usePathname();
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
    <div className="min-h-dvh bg-ivory overflow-x-clip">
      <Sidebar
        salonName={session.salonName}
        branchName={session.branchName}
        userName={session.fullName}
        role={session.role}
        isOpen={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
      />

      {/* Mobile Topbar */}
      <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-border bg-warm-white/95 px-4 backdrop-blur-sm lg:hidden">
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          aria-label="Open navigation menu"
          aria-expanded={mobileMenuOpen}
          className="inline-flex h-9 w-9 items-center justify-center rounded-[var(--radius-control)] border border-border bg-warm-white text-deep-espresso hover:bg-soft-oat cursor-pointer"
        >
          <Menu className="h-4 w-4" aria-hidden="true" />
        </button>
        <BrandMark />
        <div className="w-9" aria-hidden="true" />
      </header>

      {/* Main Content Area */}
      <main className="lg:pl-64 min-w-0">
        <div className="mx-auto max-w-[1380px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <WorkspaceMotion routeKey={pathname}>{children}</WorkspaceMotion>
        </div>
      </main>
    </div>
  );
}
