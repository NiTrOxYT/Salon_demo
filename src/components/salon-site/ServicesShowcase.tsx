"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import LiquidDrag, {
  type LiquidDragHandle,
  type LiquidDragItem,
} from "@/components/ui/LiquidDrag";

export interface ShowcaseServiceItem {
  id: string;
  name: string;
  priceFormatted: string;
  durationFormatted: string;
}

export interface ShowcaseCard {
  title: string;
  subtitle: string;
  href: string;
  image: string;
  video?: string;
  minPriceFormatted: string | null;
  serviceCount: number;
  items: ShowcaseServiceItem[];
}

const EASE_OUT_EXPO = "cubic-bezier(0.22, 1, 0.36, 1)";

export function ServicesShowcase({ cards }: { cards: ShowcaseCard[] }) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [inView, setInView] = useState(false);
  const [isDesktop, setIsDesktop] = useState(false);
  const [mobileInteracting, setMobileInteracting] = useState(false);
  const [displayFont, setDisplayFont] = useState(
    '"Schibsted Grotesk", system-ui, sans-serif',
  );
  const stageRef = useRef<HTMLDivElement>(null);
  const mobileWrapRef = useRef<HTMLDivElement>(null);
  const liquidRef = useRef<LiquidDragHandle>(null);
  const videoRefs = useRef<Record<string, HTMLVideoElement | null>>({});
  const mobileVideoRef = useRef<HTMLVideoElement | null>(null);

  const liquidItems: LiquidDragItem[] = useMemo(
    () =>
      cards.map((card) => ({
        title: card.title,
        image: card.image,
        background: "#14110f",
        color: "#fffdf8",
        alt: card.subtitle,
      })),
    [cards],
  );

  // Read exact next/font resolved family name and track viewport breakpoint
  useEffect(() => {
    const sample = mobileWrapRef.current?.querySelector(".font-display");
    if (sample) {
      const fam = window.getComputedStyle(sample).fontFamily;
      if (fam) setDisplayFont(fam);
    }
    const mq = window.matchMedia("(min-width: 1024px)");
    const syncMq = () => setIsDesktop(mq.matches);
    syncMq();
    mq.addEventListener("change", syncMq);
    return () => mq.removeEventListener("change", syncMq);
  }, []);

  useEffect(() => {
    const desktopEl = stageRef.current;
    const mobileEl = mobileWrapRef.current;
    if (typeof IntersectionObserver === "undefined") return;
    const targets = [desktopEl, mobileEl].filter(Boolean) as HTMLElement[];
    if (targets.length === 0) return;

    const visibleSet = new Set<Element>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) visibleSet.add(entry.target);
          else visibleSet.delete(entry.target);
        }
        setInView(visibleSet.size > 0);
      },
      { threshold: 0.15 },
    );
    targets.forEach((t) => io.observe(t));
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    const reduceMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const isDesktop =
      typeof window !== "undefined" &&
      window.matchMedia("(min-width: 1024px)").matches;
    const activeTitle = cards[activeIndex < cards.length ? activeIndex : 0]?.title;

    Object.entries(videoRefs.current).forEach(([title, vid]) => {
      if (!vid) return;
      if (isDesktop && !reduceMotion && inView && title === activeTitle) {
        vid.play().catch(() => {
          // Low-power mode keeps poster visible
        });
      } else {
        vid.pause();
      }
    });

    const mVid = mobileVideoRef.current;
    if (mVid) {
      if (!isDesktop && !reduceMotion && inView && !mobileInteracting) {
        mVid.play().catch(() => {
          // Low-power mode keeps LiquidDrag poster visible
        });
      } else {
        mVid.pause();
      }
    }
  }, [activeIndex, inView, mobileInteracting, cards]);

  if (cards.length === 0) return null;

  const safeIndex = activeIndex < cards.length ? activeIndex : 0;
  const active = cards[safeIndex];
  if (!active) return null;

  const step = (delta: number) => {
    setActiveIndex((prev) => (prev + delta + cards.length) % cards.length);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown" || e.key === "ArrowRight") {
      e.preventDefault();
      step(1);
    } else if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
      e.preventDefault();
      step(-1);
    } else if (e.key === "Home") {
      e.preventDefault();
      setActiveIndex(0);
    } else if (e.key === "End") {
      e.preventDefault();
      setActiveIndex(cards.length - 1);
    }
  };

  return (
    <div className="space-y-6">
      {/* Mobile / tablet (< lg): LiquidDrag WebGL2 shader carousel + ambient looping video at rest */}
      <div
        ref={mobileWrapRef}
        data-editorial-reveal
        className="lg:hidden space-y-5"
      >
        <div
          role="tablist"
          aria-label="Service categories"
          className="flex gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {cards.map((card, idx) => {
            const isActive = idx === safeIndex;
            return (
              <button
                key={card.title}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => {
                  if (liquidRef.current) liquidRef.current.goTo(idx);
                  else setActiveIndex(idx);
                }}
                className={`shrink-0 rounded-full px-4 py-2 text-[13.5px] font-semibold transition-colors motion-reduce:transition-none cursor-pointer ${
                  isActive
                    ? "bg-[var(--color-obsidian-espresso)] text-warm-white"
                    : "bg-[var(--color-soft-oat)] text-[var(--color-obsidian-espresso)]/75 hover:text-[var(--color-obsidian-espresso)]"
                }`}
              >
                {card.title}
              </button>
            );
          })}
        </div>

        {/* Locked 1:1 WebGL2 LiquidDrag stage with seamless resting video overlay */}
        <div className="relative aspect-square w-full max-w-[520px] mx-auto overflow-hidden rounded-[var(--radius-outer)] bg-[var(--color-obsidian-espresso)]">
          <div
            data-parallax-subtle
            className="absolute inset-x-0 top-[-5%] bottom-[-5%] will-change-transform"
          >
            <LiquidDrag
              ref={liquidRef}
              items={liquidItems}
              initialIndex={0}
              fullBleed
              draggable
              keyboard
              showArrows
              loop
              duration={0.85}
              dragSensitivity={1.05}
              distortion={1}
              dispersion={1}
              shine={1}
              titleSize={0.82}
              rotateImages={false}
              fontFamily={displayFont}
              fontWeight={600}
              maxDpr={1.5}
              ariaLabel="Salon services showcase"
              onIndexChange={setActiveIndex}
              onInteractionChange={setMobileInteracting}
            />

            {/* Ambient looping video loads only once scrolled into view on mobile */}
            {active.video ? (
              <video
                key={active.title}
                ref={mobileVideoRef}
                src={!isDesktop && inView ? active.video : undefined}
                poster={active.image}
                muted
                loop
                playsInline
                preload="none"
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center motion-reduce:transition-none"
                style={{
                  opacity: mobileInteracting ? 0 : 1,
                  transition: `opacity ${mobileInteracting ? "140ms" : "320ms"} ${EASE_OUT_EXPO}`,
                }}
              />
            ) : null}
          </div>

          {/* Quiet top progress hairline segments (non-interactive) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-5 top-4 z-[2] flex gap-1.5"
          >
            {cards.map((card, idx) => (
              <span
                key={card.title}
                className="h-[2px] flex-1 overflow-hidden rounded-full bg-warm-white/30"
              >
                <span
                  className="block h-full w-full origin-left bg-warm-white motion-reduce:transition-none"
                  style={{
                    transform: idx === safeIndex ? "scaleX(1)" : "scaleX(0)",
                    transition: `transform 460ms ${EASE_OUT_EXPO}`,
                  }}
                />
              </span>
            ))}
          </div>

          {/* Soft top legibility scrim so progress bars read clearly on light shots */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 z-[1] h-20 bg-gradient-to-b from-[#120F0D]/45 to-transparent"
          />
        </div>

        {/* Clean mobile active info + CTA row below the liquid stage */}
        <div className="flex items-center justify-between gap-4 max-w-[520px] mx-auto pt-1">
          <div className="min-w-0 space-y-0.5">
            <p className="font-display font-semibold text-[24px] leading-[1.05] tracking-[-0.03em] text-[var(--color-obsidian-espresso)]">
              {active.title}
            </p>
            <p className="text-[13.5px] text-muted-coffee tabular-nums">
              {active.subtitle}
            </p>
          </div>
          <a
            href={active.href}
            className="inline-flex h-11 shrink-0 items-center gap-2 rounded-[var(--radius-control)] bg-[var(--color-signal-terracotta)] px-5 text-[13.5px] font-semibold text-warm-white hover:bg-[var(--color-signal-terracotta-hover)] transition-colors motion-reduce:transition-none"
          >
            <span>View services</span>
            <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </a>
        </div>
      </div>

      {/* Desktop (lg+): Top-to-bottom locked square video stage + 4 monumental rows */}
      <div className="hidden lg:grid gap-12 lg:grid-cols-12 lg:items-stretch">
        {/* Left: Uniform 1:1 Cinema Video Stage */}
        <div
          ref={stageRef}
          data-editorial-reveal
          className="lg:col-span-6 min-w-0 relative overflow-hidden rounded-[var(--radius-outer)] bg-[var(--color-obsidian-espresso)] aspect-square w-full max-w-[580px]"
        >
          {/* Subtle parallax wrapper (±4% travel keeps framing sharp) */}
          <div
            data-parallax-subtle
            className="absolute inset-x-0 top-[-5%] bottom-[-5%] will-change-transform"
          >
            {cards.map((card, idx) => {
              const isActive = idx === safeIndex;
              const sharedStyle: React.CSSProperties = {
                opacity: isActive ? 1 : 0,
                transform: isActive
                  ? "scale(1) translate3d(0,0,0)"
                  : "scale(1.04) translate3d(0,0,0)",
                clipPath: isActive
                  ? "inset(0% 0% 0% 0%)"
                  : "inset(0% 0% 5% 0%)",
                transition: `opacity 520ms ${EASE_OUT_EXPO}, transform 680ms ${EASE_OUT_EXPO}, clip-path 580ms ${EASE_OUT_EXPO}`,
              };

              if (card.video) {
                return (
                  <video
                    key={card.title}
                    ref={(node) => {
                      videoRefs.current[card.title] = node;
                    }}
                    src={isDesktop && inView && isActive ? card.video : undefined}
                    poster={card.image}
                    muted
                    loop
                    playsInline
                    preload="none"
                    aria-label={card.title}
                    aria-hidden={!isActive}
                    className="absolute inset-0 h-full w-full object-cover object-center motion-reduce:transition-none"
                    style={sharedStyle}
                  />
                );
              }

              return (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  key={card.title}
                  src={card.image}
                  alt={card.title}
                  loading="lazy"
                  decoding="async"
                  aria-hidden={!isActive}
                  className="absolute inset-0 h-full w-full object-cover object-center motion-reduce:transition-none"
                  style={sharedStyle}
                />
              );
            })}
          </div>

          {/* Legibility scrims */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-[#120F0D]/42 via-[#120F0D]/14 to-transparent"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#120F0D]/92 via-[#120F0D]/26 to-transparent"
          />

          {/* Bottom overlay bar */}
          <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 p-8">
            <div className="space-y-1.5 min-w-0">
              <p className="font-display font-semibold text-[clamp(1.85rem,3.2vw,2.75rem)] leading-[1.0] tracking-[-0.03em] text-warm-white">
                {active.title}
              </p>
              <p className="text-[14px] text-soft-oat/85 tabular-nums">
                {active.subtitle}
              </p>
            </div>

            <a
              href={active.href}
              className="inline-flex h-11 shrink-0 items-center gap-2 rounded-[var(--radius-control)] bg-[var(--color-signal-terracotta)] px-5 text-[13.5px] font-semibold text-warm-white hover:bg-[var(--color-signal-terracotta-hover)] transition-colors motion-reduce:transition-none"
            >
              <span>View services</span>
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </a>
          </div>

          {/* Top progress hairline segments */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-8 top-5 flex gap-1.5"
          >
            {cards.map((card, idx) => (
              <span
                key={card.title}
                className="h-[2px] flex-1 overflow-hidden rounded-full bg-warm-white/25"
              >
                <span
                  className="block h-full w-full origin-left bg-warm-white motion-reduce:transition-none"
                  style={{
                    transform: idx === safeIndex ? "scaleX(1)" : "scaleX(0)",
                    transition: `transform 460ms ${EASE_OUT_EXPO}`,
                  }}
                />
              </span>
            ))}
          </div>
        </div>

        {/* Right: Monumental 4-Row Discipline Index */}
        <nav
          data-editorial-reveal
          aria-label="Explore salon disciplines"
          className="flex lg:col-span-6 flex-col min-w-0 border-t border-[var(--color-obsidian-espresso)]/15"
        >
          {cards.map((card, idx) => {
            const isActive = idx === safeIndex;
            return (
              <a
                key={card.title}
                href={card.href}
                onMouseEnter={() => setActiveIndex(idx)}
                onFocus={() => setActiveIndex(idx)}
                onKeyDown={handleKeyDown}
                className="group relative flex flex-1 items-center justify-between gap-6 border-b border-[var(--color-obsidian-espresso)]/15 py-5 text-left focus-visible:outline-offset-[-2px]"
              >
                <span className="flex items-center gap-5 min-w-0">
                  <span className="relative h-[72px] w-[72px] shrink-0 overflow-hidden rounded-[var(--radius-inner)] bg-[var(--color-obsidian-espresso)]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={card.image}
                      alt=""
                      aria-hidden="true"
                      width={72}
                      height={72}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover object-center motion-reduce:transition-none"
                      style={{
                        opacity: isActive ? 1 : 0.62,
                        transform: isActive
                          ? "scale(1.06) translate3d(0,0,0)"
                          : "scale(1) translate3d(0,0,0)",
                        transition: `opacity 320ms ease, transform 460ms ${EASE_OUT_EXPO}`,
                      }}
                    />
                  </span>

                  <span
                    className="font-display font-semibold text-[clamp(2rem,3.1vw,2.9rem)] leading-[1.0] tracking-[-0.035em] break-words min-w-0 motion-reduce:transition-none"
                    style={{
                      color: isActive
                        ? "var(--color-obsidian-espresso)"
                        : "rgba(20, 17, 15, 0.34)",
                      transform: isActive
                        ? "translate3d(6px, 0, 0)"
                        : "translate3d(0, 0, 0)",
                      transition: `color 280ms ease, transform 420ms ${EASE_OUT_EXPO}`,
                    }}
                  >
                    {card.title}
                  </span>
                </span>

                <span className="flex shrink-0 items-center gap-5">
                  <span className="flex flex-col items-end tabular-nums">
                    {card.minPriceFormatted ? (
                      <span
                        className="text-[15px] font-semibold transition-colors motion-reduce:transition-none"
                        style={{
                          color: isActive
                            ? "var(--color-obsidian-espresso)"
                            : "var(--color-muted-coffee)",
                        }}
                      >
                        From {card.minPriceFormatted}
                      </span>
                    ) : null}
                    {card.serviceCount > 0 ? (
                      <span className="text-[12.5px] text-muted-coffee">
                        {card.serviceCount}{" "}
                        {card.serviceCount === 1 ? "service" : "services"}
                      </span>
                    ) : null}
                  </span>

                  <span
                    aria-hidden="true"
                    className="inline-flex h-10 w-10 items-center justify-center rounded-full border motion-reduce:transition-none"
                    style={{
                      borderColor: isActive
                        ? "var(--color-signal-terracotta)"
                        : "rgba(20, 17, 15, 0.16)",
                      backgroundColor: isActive
                        ? "var(--color-signal-terracotta)"
                        : "transparent",
                      color: isActive
                        ? "var(--color-warm-white)"
                        : "rgba(20, 17, 15, 0.45)",
                      transform: isActive
                        ? "translate3d(2px, -2px, 0)"
                        : "translate3d(0, 0, 0)",
                      transition: `background-color 280ms ease, border-color 280ms ease, color 280ms ease, transform 360ms ${EASE_OUT_EXPO}`,
                    }}
                  >
                    <ArrowUpRight className="h-4 w-4" />
                  </span>
                </span>

                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-[-1px] h-[2px] origin-left bg-[var(--color-signal-terracotta)] motion-reduce:transition-none"
                  style={{
                    transform: isActive ? "scaleX(1)" : "scaleX(0)",
                    transition: `transform 460ms ${EASE_OUT_EXPO}`,
                  }}
                />
              </a>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
