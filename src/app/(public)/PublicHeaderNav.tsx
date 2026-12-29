"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowUpRight, User } from "lucide-react";

interface PublicHeaderNavProps {
  isLoggedIn: boolean;
  customerFirstName: string | null;
}

export function PublicHeaderNav({
  isLoggedIn,
  customerFirstName,
}: PublicHeaderNavProps) {
  const pathname = usePathname();
  const isBookingPage = pathname.startsWith("/booking");
  const isAccountPage = pathname.startsWith("/account");

  return (
    <nav
      aria-label="Salon navigation"
      className="flex items-center gap-4 sm:gap-6 text-[13.5px] font-medium shrink-0"
    >
      <Link
        href="/"
        className="hidden md:inline text-warm-white/80 hover:text-warm-white transition-colors"
      >
        Home
      </Link>
      <Link
        href="/menu"
        className="hidden sm:inline text-warm-white/80 hover:text-warm-white transition-colors"
      >
        Services
      </Link>
      <Link
        href="/stylists"
        className="hidden sm:inline text-warm-white/80 hover:text-warm-white transition-colors"
      >
        Stylists
      </Link>

      {isBookingPage ? (
        isLoggedIn ? (
          <Link
            href="/account"
            className="inline-flex h-10 items-center gap-2 rounded-[var(--radius-control)] border border-warm-white/25 px-4 text-[13px] font-semibold text-warm-white hover:border-warm-white transition-colors"
          >
            <User className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{customerFirstName || "Account"}</span>
          </Link>
        ) : (
          <Link
            href="/account/login?next=/booking"
            className="inline-flex h-10 items-center gap-2 rounded-[var(--radius-control)] bg-[var(--color-signal-terracotta)] px-4 text-[13px] font-semibold text-warm-white hover:bg-[var(--color-signal-terracotta-hover)] transition-colors"
          >
            <User className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Login</span>
          </Link>
        )
      ) : (
        <>
          {!isAccountPage ? (
            <Link
              href={isLoggedIn ? "/account" : "/account/login"}
              className="hidden sm:inline text-warm-white/80 hover:text-warm-white transition-colors"
            >
              {isLoggedIn ? customerFirstName || "Account" : "Login"}
            </Link>
          ) : null}
          <Link
            href="/booking"
            className="inline-flex h-10 items-center gap-2 rounded-[var(--radius-control)] bg-[var(--color-signal-terracotta)] px-4 text-[13px] font-semibold text-warm-white hover:bg-[var(--color-signal-terracotta-hover)] transition-colors"
          >
            <span>Book now</span>
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </>
      )}
    </nav>
  );
}
