"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

interface SalonHeaderProps {
  salonName: string;
}

/**
 * Transparent over the full-bleed parallax hero at scroll 0,
 * sliding smoothly up on scroll down and smoothly down on scroll up from anywhere on the page.
 * Uses explicit transform: translate3d(...) + inline transition so Tailwind v4's `translate`
 * property never bypasses the slide animation.
 */
export function SalonHeader({ salonName }: SalonHeaderProps) {
  const [scrolled, setScrolled] = useState(false);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    let lastY = Math.max(
      0,
      window.scrollY || document.documentElement.scrollTop || 0,
    );
    let ticking = false;

    const update = () => {
      const currentY = Math.max(
        0,
        window.scrollY || document.documentElement.scrollTop || 0,
      );
      const maxScroll = Math.max(
        0,
        document.documentElement.scrollHeight - window.innerHeight,
      );
      const delta = currentY - lastY;

      setScrolled(currentY > 48);

      if (currentY < 64) {
        setHidden(false);
      } else if (currentY < maxScroll - 8) {
        // 6px deadzone prevents micro-jitter flickers on touch and trackpad
        if (delta > 6) setHidden(true);
        else if (delta < -6) setHidden(false);
      }

      lastY = currentY;
      ticking = false;
    };

    const onScroll = () => {
      if (!ticking) {
        ticking = true;
        window.requestAnimationFrame(update);
      }
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      onFocusCapture={() => setHidden(false)}
      className={`fixed inset-x-0 top-0 z-50 will-change-transform ${
        hidden ? "pointer-events-none" : "pointer-events-auto"
      } ${
        scrolled
          ? "bg-[var(--color-obsidian-espresso)]/96 md:bg-[var(--color-obsidian-espresso)]/92 md:backdrop-blur-md border-b border-warm-white/10"
          : "bg-transparent"
      }`}
      style={{
        transform: hidden ? "translate3d(0, -100%, 0)" : "translate3d(0, 0, 0)",
        transition:
          "transform 520ms cubic-bezier(0.22, 1, 0.36, 1), background-color 320ms ease, border-color 320ms ease",
      }}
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
