"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";

export interface MenuServiceItem {
  id: string;
  name: string;
  description: string | null;
  priceFormatted: string;
  durationFormatted: string;
}

export interface MenuCategoryGroup {
  slug: string;
  name: string;
  items: MenuServiceItem[];
}

const EASE_OUT_EXPO = "cubic-bezier(0.22, 1, 0.36, 1)";

export function MenuAccordion({
  categories,
}: {
  categories: MenuCategoryGroup[];
}) {
  const [openIndex, setOpenIndex] = useState<number>(0);
  const sectionRef = useRef<HTMLDivElement>(null);
  const lockedRef = useRef(false);
  const lastSwitchRef = useRef(0);

  // Respect direct hash links like #cat-facial (e.g. clicking "View services" above)
  useEffect(() => {
    const syncHash = () => {
      const hash = window.location.hash.replace(/^#/, "");
      if (!hash.startsWith("cat-")) return;
      const slug = hash.slice(4);
      const found = categories.findIndex((c) => c.slug === slug);
      if (found >= 0) {
        lockedRef.current = true;
        setOpenIndex(found);
      }
    };
    syncHash();
    window.addEventListener("hashchange", syncHash);
    return () => window.removeEventListener("hashchange", syncHash);
  }, [categories]);

  // Auto-open categories one by one while scrolling until the user clicks manually
  useEffect(() => {
    if (categories.length <= 1) return;
    const el = sectionRef.current;
    if (!el) return;

    let rafId = 0;

    const evaluate = () => {
      rafId = 0;
      if (lockedRef.current) return;
      const now = performance.now();
      if (now - lastSwitchRef.current < 320) return;

      const vh =
        window.innerHeight || document.documentElement.clientHeight || 800;
      const rect = el.getBoundingClientRect();
      // Only step while #menu is comfortably in view
      if (rect.top > vh * 0.65 || rect.bottom < vh * 0.25) return;

      // Map vertical travel across the section to 0..categories.length - 1
      const totalSpan = Math.max(1, rect.height + vh * 0.15);
      const scrolled = Math.max(0, vh * 0.55 - rect.top);
      const ratio = Math.min(0.999, Math.max(0, scrolled / totalSpan));
      const nextIdx = Math.floor(ratio * categories.length);

      setOpenIndex((prev) => {
        if (prev === nextIdx) return prev;
        lastSwitchRef.current = now;
        return nextIdx;
      });
    };

    const onScroll = () => {
      if (!lockedRef.current && !rafId) {
        rafId = requestAnimationFrame(evaluate);
      }
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [categories.length]);

  const handleToggle = (idx: number) => {
    lockedRef.current = true;
    setOpenIndex((prev) => (prev === idx ? -1 : idx));
  };

  const handleNavJump = (idx: number) => {
    lockedRef.current = true;
    setOpenIndex(idx);
  };

  return (
    <div ref={sectionRef} className="grid gap-12 lg:grid-cols-12">
      {/* Sticky Left Column */}
      <div className="lg:col-span-4 lg:sticky lg:top-24 lg:self-start space-y-5">
        <h2 className="font-display font-semibold text-[clamp(2.3rem,4.2vw,3.4rem)] leading-[1.02] tracking-[-0.03em] text-[var(--color-obsidian-espresso)]">
          Full{" "}
          <span className="text-[var(--color-signal-terracotta)]">menu.</span>
        </h2>
        <p className="max-w-[30ch] text-[14.5px] leading-[1.6] text-muted-coffee">
          Live rates and chair durations straight from the salon system. Tap any
          category to expand or book a slot.
        </p>

        {categories.length > 1 ? (
          <nav
            aria-label="Menu categories"
            className="flex flex-wrap gap-x-4 gap-y-2 lg:flex-col lg:items-start pt-1"
          >
            {categories.map((cat, idx) => {
              const isOpen = openIndex === idx;
              return (
                <a
                  key={cat.slug}
                  href={`#cat-${cat.slug}`}
                  onClick={() => handleNavJump(idx)}
                  className="text-[13.5px] font-medium transition-colors motion-reduce:transition-none"
                  style={{
                    color: isOpen
                      ? "var(--color-signal-terracotta)"
                      : "var(--color-muted-coffee)",
                    transform: isOpen ? "translate3d(4px, 0, 0)" : "translate3d(0, 0, 0)",
                    transition: `color 240ms ease, transform 300ms ${EASE_OUT_EXPO}`,
                  }}
                >
                  {cat.name}
                </a>
              );
            })}
          </nav>
        ) : null}
      </div>

      {/* Right Column: Single-Open Collapsible Accordion */}
      <div className="lg:col-span-8 min-w-0 min-h-[360px]">
        {categories.length === 0 ? (
          <p className="border-t border-border py-10 text-[15px] text-muted-coffee">
            Menu items are being updated. Visit{" "}
            <Link
              href="/booking"
              className="underline text-[var(--color-signal-terracotta)]"
            >
              online booking
            </Link>{" "}
            for open slots.
          </p>
        ) : (
          <div className="border-t-2 border-[var(--color-obsidian-espresso)] divide-y divide-[var(--color-obsidian-espresso)]/18">
            {categories.map((category, idx) => {
              const isOpen = openIndex === idx;
              const panelId = `menu-panel-${category.slug}`;
              return (
                <div
                  key={category.slug}
                  id={`cat-${category.slug}`}
                  className="scroll-mt-24"
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => handleToggle(idx)}
                    className="group flex w-full items-center justify-between gap-4 py-6 text-left cursor-pointer"
                  >
                    <div className="flex items-baseline gap-4 min-w-0">
                      <h3
                        className="font-display text-[22px] sm:text-[26px] font-extrabold uppercase tracking-[-0.025em] transition-colors motion-reduce:transition-none"
                        style={{
                          color: isOpen
                            ? "var(--color-obsidian-espresso)"
                            : "rgba(20, 17, 15, 0.55)",
                        }}
                      >
                        {category.name}
                      </h3>
                      <span className="text-[12.5px] font-medium text-muted-coffee tabular-nums">
                        {category.items.length}{" "}
                        {category.items.length === 1 ? "service" : "services"}
                      </span>
                    </div>

                    <span
                      aria-hidden="true"
                      className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border motion-reduce:transition-none"
                      style={{
                        borderColor: isOpen
                          ? "var(--color-signal-terracotta)"
                          : "rgba(20, 17, 15, 0.18)",
                        backgroundColor: isOpen
                          ? "var(--color-signal-terracotta)"
                          : "transparent",
                        color: isOpen
                          ? "var(--color-warm-white)"
                          : "var(--color-obsidian-espresso)",
                        transform: isOpen
                          ? "rotate(45deg)"
                          : "rotate(0deg)",
                        transition: `transform 360ms ${EASE_OUT_EXPO}, background-color 240ms ease, border-color 240ms ease, color 240ms ease`,
                      }}
                    >
                      <Plus className="h-4 w-4" />
                    </span>
                  </button>

                  {/* Smooth CSS grid-row collapse with zero JS height measurements */}
                  <div
                    id={panelId}
                    role="region"
                    aria-hidden={!isOpen}
                    className="grid motion-reduce:transition-none"
                    style={{
                      gridTemplateRows: isOpen ? "1fr" : "0fr",
                      transition: `grid-template-rows 400ms ${EASE_OUT_EXPO}`,
                    }}
                  >
                    <div className="overflow-hidden">
                      <ul
                        className="divide-y divide-border pb-4 motion-reduce:transition-none"
                        style={{
                          opacity: isOpen ? 1 : 0,
                          transform: isOpen
                            ? "translate3d(0, 0, 0)"
                            : "translate3d(0, -6px, 0)",
                          transition: `opacity 300ms ease ${isOpen ? "80ms" : "0ms"}, transform 360ms ${EASE_OUT_EXPO}`,
                        }}
                      >
                        {category.items.map((svc) => (
                          <li key={svc.id}>
                            <Link
                              href="/booking"
                              tabIndex={isOpen ? undefined : -1}
                              className="group flex items-baseline justify-between gap-6 py-4 -mx-3 px-3 rounded-[var(--radius-inner)] hover:bg-soft-oat/60 transition-colors"
                            >
                              <div className="min-w-0 space-y-0.5">
                                <p className="text-[16px] font-semibold text-[var(--color-obsidian-espresso)] group-hover:text-[var(--color-signal-terracotta)] transition-colors">
                                  {svc.name}
                                </p>
                                {svc.description ? (
                                  <p className="text-[13px] text-muted-coffee max-w-[52ch]">
                                    {svc.description}
                                  </p>
                                ) : null}
                              </div>
                              <div className="flex items-baseline gap-4 shrink-0 tabular-nums">
                                <span className="hidden sm:inline text-[12.5px] text-muted-coffee">
                                  {svc.durationFormatted}
                                </span>
                                <span className="font-display text-[19px] sm:text-[21px] font-extrabold text-[var(--color-obsidian-espresso)]">
                                  {svc.priceFormatted}
                                </span>
                              </div>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
