"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

interface SalonHeaderProps {
  salonName: string;
}

/**
 * Transparent over the full-bleed parallax hero at scroll 0,
 * transitioning cleanly to translucent obsidian on scroll so nav links stay crisp on every band.
 * Shows only the salon emblem WebP mark on the top-left (zero text underneath).
 */
export function SalonHeader({ salonName }: SalonHeaderProps) {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 48);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition-colors duration-300 ${
        scrolled
          ? "bg-[var(--color-obsidian-espresso)]/90 backdrop-blur-md border-b border-warm-white/10"
          : "bg-transparent"
      }`}
    >
      <div className="flex h-[76px] w-full items-center justify-between gap-4 px-5 sm:px-8 lg:px-10">
        <a
          href="#top"
          aria-label={salonName}
          title={salonName}
          className="inline-flex h-12 w-12 shrink-0 items-center justify-center hover:opacity-85 transition-opacity"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/salon-mark-light.webp"
            alt={salonName}
            width={44}
            height={44}
            loading="eager"
            fetchPriority="high"
            className="h-11 w-11 object-contain"
          />
        </a>

        <nav
          aria-label="Primary salon navigation"
          className="flex items-center gap-6 text-[13.5px] font-medium shrink-0"
        >
          <a
            href="#services"
            className="hidden md:inline text-warm-white/85 hover:text-warm-white transition-colors"
          >
            Services
          </a>
          <a
            href="#space"
            className="hidden md:inline text-warm-white/85 hover:text-warm-white transition-colors"
          >
            Our space
          </a>
          <a
            href="#stylists"
            className="hidden md:inline text-warm-white/85 hover:text-warm-white transition-colors"
          >
            Stylists
          </a>
          <a
            href="#visit"
            className="hidden sm:inline text-warm-white/85 hover:text-warm-white transition-colors"
          >
            Contact
          </a>
          <Link
            href="/booking"
            className="inline-flex h-10 items-center gap-2 rounded-[var(--radius-control)] bg-[var(--color-signal-terracotta)] px-4 text-[13px] font-semibold text-warm-white hover:bg-[var(--color-signal-terracotta-hover)] transition-colors"
          >
            <span>Book now</span>
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </nav>
      </div>
    </header>
  );
}
