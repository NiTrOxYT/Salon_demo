"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { Shuffle } from "@/components/ui/Shuffle";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}

export interface ParallaxScrollingProps {
  /** Primary salon name displayed as the monumental ghosted background wordmark */
  title: string;
  /** Optional second ghosted wordmark line behind the subject */
  accentTitle?: string;
  /** Crisp bottom-left foreground headline lines (white) */
  headlineLines?: string[];
  /** Crisp bottom-left closing headline word/line (signal terracotta) */
  headlineAccent?: string;
  /** Optional short witty/informative one-liner beneath the headline */
  tagline?: string;
  /** Seamless studio portrait (edges feathered into matching dark studio canvas) */
  portraitSrc: string;
  /** Optional subtle dark transitional content directly below the hero */
  children?: React.ReactNode;
}

/**
 * Seamless editorial portrait parallax hero (desktop + mobile parity).
 * Uses a single lightweight rAF-damped translate3d engine listening to passive scroll/touchmove
 * so mobile phones get the exact weighted, silky desktop parallax feel without hijacking native touch.
 * Desktop fine-pointer wheels add Lenis smoothing. Strictly honors prefers-reduced-motion.
 */
export function ParallaxComponent({
  title,
  accentTitle,
  headlineLines,
  headlineAccent,
  tagline,
  portraitSrc,
  children,
}: ParallaxScrollingProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const layer1Ref = useRef<HTMLDivElement>(null);
  const layer2Ref = useRef<HTMLDivElement>(null);
  const layer3Ref = useRef<HTMLDivElement>(null);
  const layer4Ref = useRef<HTMLDivElement>(null);
  const scrollCueRef = useRef<HTMLAnchorElement>(null);
  const headlineRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    if (prefersReduced) return;

    ScrollTrigger.config({ ignoreMobileResize: true });

    // Clean initial entrance on the inner headline node (never conflicts with Layer 3 transform)
    const introCtx = gsap.context(() => {
      if (headlineRef.current) {
        gsap.from(headlineRef.current, {
          y: 22,
          duration: 0.75,
          ease: "power3.out",
          clearProps: "transform",
        });
      }
    });

    const isFinePointer = window.matchMedia(
      "(hover: hover) and (pointer: fine)",
    ).matches;

    let heroHeight = stageRef.current?.offsetHeight || window.innerHeight;
    let targetY = getScrollY();
    let currentY = targetY;
    let rafId: number | null = null;
    let disposed = false;

    function getScrollY(): number {
      return (
        window.scrollY ||
        window.pageYOffset ||
        document.documentElement.scrollTop ||
        document.body.scrollTop ||
        0
      );
    }

    function applyTransforms(scrollPos: number) {
      const clamped = Math.max(0, Math.min(heroHeight * 1.15, scrollPos));
      const progress = Math.min(1, clamped / Math.max(1, heroHeight));

      // Weighted depth velocities matching desktop @osmosupply feel on EVERY screen
      if (layer1Ref.current) {
        const y1 = clamped * 0.52;
        layer1Ref.current.style.transform = `translate3d(0, ${y1.toFixed(2)}px, 0)`;
      }
      if (layer2Ref.current) {
        const y2 = clamped * 0.24;
        const scale2 = 1 + progress * 0.08;
        layer2Ref.current.style.transform = `translate3d(0, ${y2.toFixed(2)}px, 0) scale(${scale2.toFixed(4)})`;
      }
      if (layer3Ref.current) {
        const y3 = -clamped * 0.26;
        const opacity3 = Math.max(0.15, 1 - progress * 0.85);
        layer3Ref.current.style.transform = `translate3d(0, ${y3.toFixed(2)}px, 0)`;
        layer3Ref.current.style.opacity = opacity3.toFixed(3);
      }
      if (layer4Ref.current) {
        const y4 = clamped * 0.06;
        layer4Ref.current.style.transform = `translate3d(0, ${y4.toFixed(2)}px, 0)`;
      }
      if (scrollCueRef.current) {
        // Fade and lift the bottom-right scroll cue upward with the foreground headline
        const cueOpacity = Math.max(0, 1 - clamped / 120);
        scrollCueRef.current.style.opacity = cueOpacity.toFixed(3);
        scrollCueRef.current.style.transform = `translate3d(0, ${(-clamped * 0.18).toFixed(2)}px, 0)`;
        scrollCueRef.current.style.pointerEvents = cueOpacity > 0.1 ? "auto" : "none";
      }
    }

    function tick() {
      if (disposed) return;
      targetY = getScrollY();

      // Direct 1:1 tracking on touch devices prevents Android scroll lag/rubber-banding
      if (!isFinePointer) {
        currentY = targetY;
        applyTransforms(currentY);
        rafId = null;
        return;
      }

      const diff = targetY - currentY;
      if (Math.abs(diff) < 0.2) {
        currentY = targetY;
        applyTransforms(currentY);
        ScrollTrigger.update();
        rafId = null;
        return;
      }

      currentY += diff * 0.35;
      applyTransforms(currentY);
      ScrollTrigger.update();
      rafId = window.requestAnimationFrame(tick);
    }

    function requestTick() {
      targetY = getScrollY();
      if (rafId === null && !disposed) {
        rafId = window.requestAnimationFrame(tick);
      }
    }

    function onResize() {
      heroHeight = stageRef.current?.offsetHeight || window.innerHeight;
      requestTick();
    }

    // Apply initial position immediately (handles reload mid-page)
    applyTransforms(currentY);

    window.addEventListener("scroll", requestTick, { passive: true });
    window.addEventListener("resize", onResize, { passive: true });
    window.addEventListener("orientationchange", onResize, { passive: true });

    let lenis: Lenis | null = null;
    let onLenisScroll: (() => void) | null = null;
    let lenisRaf: ((time: number) => void) | null = null;

    if (isFinePointer) {
      lenis = new Lenis({
        autoRaf: false,
        lerp: 0.085,
        smoothWheel: true,
        anchors: true,
      });
      onLenisScroll = () => {
        requestTick();
        ScrollTrigger.update();
      };
      lenisRaf = (time: number) => lenis?.raf(time * 1000);
      lenis.on("scroll", onLenisScroll);
      gsap.ticker.add(lenisRaf);
      gsap.ticker.lagSmoothing(0);
    }

    const refreshTimer = window.setTimeout(() => ScrollTrigger.refresh(), 300);

    return () => {
      disposed = true;
      introCtx.revert();
      window.clearTimeout(refreshTimer);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", requestTick);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("orientationchange", onResize);
      if (lenis) {
        if (onLenisScroll) lenis.off("scroll", onLenisScroll);
        if (lenisRaf) gsap.ticker.remove(lenisRaf);
        lenis.destroy();
      }
    };
  }, []);

  const bgWord = title.trim().split(/\s+/)[0] || title;

  return (
    <div className="relative w-full bg-[#101010]">
      <section className="relative w-full">
        {/* Seamless studio canvas matched to parallax-portrait.webp edge pixels (#0c0c0c -> #212121) */}
        <div
          ref={stageRef}
          data-parallax-layers
          className="relative h-[100svh] md:h-[100dvh] w-full overflow-hidden"
          style={{
            background:
              "radial-gradient(ellipse 72% 84% at 54% 46%, #242322 0%, #151515 52%, #0c0c0c 100%)",
          }}
        >
          {/* Layer 1 — Monumental ghosted edge-to-edge background wordmark behind subject */}
          <div
            ref={layer1Ref}
            data-parallax-layer="1"
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-[14%] md:top-[16%] z-10 flex flex-col items-center justify-center select-none overflow-hidden will-change-transform"
          >
            <span
              className="font-black uppercase text-[clamp(4.8rem,20vw,21rem)] leading-[0.82] tracking-[-0.045em] text-warm-white/[0.11] md:text-warm-white/[0.075] whitespace-nowrap"
              style={{
                fontFamily: "var(--font-wordmark)",
                fontVariationSettings: '"wdth" 92',
              }}
            >
              {bgWord}
            </span>
            {accentTitle ? (
              <span
                className="font-black uppercase text-[clamp(4.8rem,20vw,21rem)] leading-[0.82] tracking-[-0.045em] text-warm-white/[0.08] md:text-warm-white/[0.05] whitespace-nowrap"
                style={{
                  fontFamily: "var(--font-wordmark)",
                  fontVariationSettings: '"wdth" 92',
                }}
              >
                {accentTitle}
              </span>
            ) : null}
          </div>

          {/* Layer 2 — Seamless full-height studio portrait (single elliptical mask on img, zero box edge) */}
          <div
            ref={layer2Ref}
            data-parallax-layer="2"
            className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex h-[86svh] md:h-[95dvh] items-end justify-center md:translate-x-[6%] origin-bottom will-change-transform"
          >
            <div className="relative h-full w-full max-w-[540px] md:max-w-[780px]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={portraitSrc}
                alt={`${title} ${accentTitle ?? ""}`.trim()}
                width={864}
                height={1152}
                loading="eager"
                fetchPriority="high"
                className="h-full w-full object-cover object-top"
                style={{
                  maskImage:
                    "radial-gradient(ellipse 50% 60% at 50% 58%, black 52%, rgba(0,0,0,0.45) 76%, transparent 98%)",
                  WebkitMaskImage:
                    "radial-gradient(ellipse 50% 60% at 50% 58%, black 52%, rgba(0,0,0,0.45) 76%, transparent 98%)",
                }}
              />
            </div>
          </div>

          {/* Subtle bottom readability scrim so bottom-left typography pops on mobile & desktop */}
          <div
            ref={layer4Ref}
            data-parallax-layer="4"
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 z-30 h-44 bg-gradient-to-t from-[var(--color-obsidian-espresso)] via-[#101010]/65 to-transparent will-change-transform"
          />

          {/* Layer 3 — Crisp bottom-left informative editorial lockup (mobile untouched; tighter/left on desktop) */}
          <div
            ref={layer3Ref}
            data-parallax-layer="3"
            className="pointer-events-none absolute inset-x-0 bottom-9 md:bottom-12 z-40 will-change-transform"
          >
            <div className="mx-auto max-w-[1440px] px-5 sm:px-10 md:max-w-none md:px-8 lg:px-10">
              <h1
                ref={headlineRef}
                data-parallax-title-in
                className="font-display font-medium text-[clamp(2.25rem,5.2vw,4.75rem)] md:text-[clamp(2.4rem,3.5vw,3.55rem)] leading-[1.01] tracking-[-0.035em] text-warm-white max-w-[16ch]"
              >
                {(headlineLines ?? [title]).map((line) => (
                  <span key={line} className="block">
                    <Shuffle
                      text={line}
                      tag="span"
                      textAlign="left"
                      effect="slide"
                      shuffleDirection="up"
                      animationMode="random"
                      duration={0.42}
                      maxDelay={0.55}
                      shuffleTimes={1}
                      ease="power3.out"
                      threshold={0.01}
                      rootMargin="0px"
                      triggerOnce
                      triggerOnHover
                      loop
                      loopDelay={5.5}
                      accentColor="#E25A2B"
                      respectReducedMotion
                    />
                  </span>
                ))}
                {(headlineAccent ?? accentTitle) ? (
                  <span className="block text-[var(--color-signal-terracotta)]">
                    <Shuffle
                      text={headlineAccent ?? accentTitle ?? ""}
                      tag="span"
                      textAlign="left"
                      effect="slide"
                      shuffleDirection="up"
                      animationMode="random"
                      duration={0.42}
                      maxDelay={0.55}
                      shuffleTimes={1}
                      ease="power3.out"
                      threshold={0.01}
                      rootMargin="0px"
                      triggerOnce
                      triggerOnHover
                      loop
                      loopDelay={6.5}
                      accentColor="#FFFDF8"
                      respectReducedMotion
                    />
                  </span>
                ) : null}
              </h1>
              {tagline ? (
                <p
                  data-parallax-title-in
                  className="mt-4 md:mt-3 max-w-[44ch] md:max-w-[38ch] pr-14 md:pr-0 text-[14px] sm:text-[15px] md:text-[13.5px] font-normal leading-[1.5] text-soft-oat/78 text-balance"
                >
                  {tagline}
                </p>
              ) : null}
            </div>
          </div>

          {/* Minimal hairline scroll indicator (bottom-right, fades out smoothly on scroll) */}
          <a
            ref={scrollCueRef}
            href="#services"
            aria-label="Scroll to services"
            className="absolute right-5 bottom-9 md:right-8 md:bottom-12 lg:right-10 z-40 inline-flex flex-col items-center gap-2.5 text-[12px] font-medium text-warm-white/70 hover:text-warm-white transition-colors will-change-transform"
          >
            <span>Scroll</span>
            <span
              aria-hidden="true"
              className="relative h-10 w-px overflow-hidden bg-warm-white/20"
            >
              <span className="animate-scroll-hairline absolute inset-x-0 top-0 h-1/2 w-full bg-[var(--color-signal-terracotta)]" />
            </span>
          </a>
        </div>
      </section>

      {/* Dark transitional reveal directly beneath the hero */}
      {children ? (
        <section className="relative z-10 bg-[var(--color-obsidian-espresso)] text-warm-white">
          {children}
        </section>
      ) : null}
    </div>
  );
}
