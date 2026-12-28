"use client";

import { useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import Lenis from "lenis";

if (typeof window !== "undefined") {
  gsap.registerPlugin(useGSAP, ScrollTrigger);
}

export interface ParallaxScrollingProps {
  /** Primary title lines (rendered bottom-left crisp + ghosted behind portrait) */
  title: string;
  /** Optional accent closing word in signal terracotta */
  accentTitle?: string;
  /** Seamless studio portrait (edges feathered into matching dark studio canvas) */
  portraitSrc: string;
  /** Optional subtle dark transitional content directly below the hero */
  children?: React.ReactNode;
}

/**
 * Seamless editorial portrait parallax hero (tone poster composition + @osmosupply depth mechanics).
 * Zero box borders, zero button clutter, zero muddy double-exposure:
 * - Layer 1 (yPercent 52): monumental ghosted display wordmark spanning behind the subject
 * - Layer 2 (yPercent 14): full-height studio portrait seamlessly feathered into #141414/#0c0c0c
 * - Layer 3 (yPercent 30): crisp bottom-left salon name lockup (only text in the hero)
 * - Layer 4 (yPercent 6): smooth bottom blend into the page below
 */
export function ParallaxComponent({
  title,
  accentTitle,
  portraitSrc,
  children,
}: ParallaxScrollingProps) {
  const parallaxRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
    if (typeof window !== "undefined") {
      ScrollTrigger.config({ ignoreMobileResize: true });
    }

    const mm = gsap.matchMedia();

      mm.add(
        {
          reduceMotion: "(prefers-reduced-motion: reduce)",
          isDesktop: "(min-width: 768px)",
        },
        (context) => {
          if (context.conditions?.reduceMotion) return;

          const isDesktop = Boolean(context.conditions?.isDesktop);
          const triggerElement = parallaxRef.current?.querySelector(
            "[data-parallax-layers]",
          );

          if (triggerElement) {
            const tl = gsap.timeline({
              scrollTrigger: {
                trigger: triggerElement,
                start: "0% 0%",
                end: "100% 0%",
                scrub: 0,
                invalidateOnRefresh: true,
              },
            });

            const layers = [
              { layer: "1", yPercent: isDesktop ? 52 : 34 },
              { layer: "2", yPercent: isDesktop ? 14 : 10 },
              { layer: "3", yPercent: isDesktop ? 30 : 18 },
              { layer: "4", yPercent: isDesktop ? 6 : 4 },
            ];

            layers.forEach((layerObj, idx) => {
              const targets = triggerElement.querySelectorAll(
                `[data-parallax-layer="${layerObj.layer}"]`,
              );
              if (!targets.length) return;
              tl.to(
                targets,
                {
                  yPercent: layerObj.yPercent,
                  ease: "none",
                },
                idx === 0 ? undefined : "<",
              );
            });
          }

          // Smooth Lenis scrolling on BOTH desktop and mobile (autoRaf: false so gsap.ticker is the single loop)
          const lenis = new Lenis({
            autoRaf: false,
            lerp: isDesktop ? 0.085 : 0.1,
            smoothWheel: true,
            syncTouch: true,
            syncTouchLerp: 0.09,
            touchInertiaExponent: 1.5,
            touchMultiplier: 1.15,
            anchors: true,
          });

          const onScroll = () => ScrollTrigger.update();
          const raf = (time: number) => lenis.raf(time * 1000);

          lenis.on("scroll", onScroll);
          gsap.ticker.add(raf);
          gsap.ticker.lagSmoothing(0);

          return () => {
            lenis.off("scroll", onScroll);
            gsap.ticker.remove(raf);
            lenis.destroy();
          };
        },
        parallaxRef,
      );

      gsap.from("[data-parallax-title-in]", {
        y: 22,
        duration: 0.85,
        ease: "power3.out",
        clearProps: "transform",
      });

      return () => mm.revert();
    },
    { scope: parallaxRef },
  );

  const bgWord = title.trim().split(/\s+/)[0] || title;

  return (
    <div
      ref={parallaxRef}
      className="relative w-full overflow-x-clip bg-[#101010]"
    >
      <section className="relative w-full">
        {/* Seamless studio canvas matched to parallax-portrait.jpg edge pixels (#0c0c0c -> #212121) */}
        <div
          data-parallax-layers
          className="relative h-[100svh] md:h-[100dvh] w-full overflow-hidden"
          style={{
            background:
              "radial-gradient(ellipse 72% 84% at 54% 46%, #242322 0%, #151515 52%, #0c0c0c 100%)",
          }}
        >
          {/* Layer 1 — Monumental ghosted edge-to-edge background wordmark behind subject */}
          <div
            data-parallax-layer="1"
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-[14%] md:top-[16%] z-10 flex flex-col items-center justify-center select-none overflow-hidden will-change-transform"
          >
            <span className="font-display font-black uppercase text-[clamp(4.8rem,20vw,21rem)] leading-[0.82] tracking-[-0.045em] text-warm-white/[0.065] whitespace-nowrap">
              {bgWord}
            </span>
            {accentTitle ? (
              <span className="font-display font-black uppercase text-[clamp(4.8rem,20vw,21rem)] leading-[0.82] tracking-[-0.045em] text-warm-white/[0.045] whitespace-nowrap">
                {accentTitle}
              </span>
            ) : null}
          </div>

          {/* Layer 2 — Seamless full-height studio portrait (feathered edges, zero box border) */}
          <div
            data-parallax-layer="2"
            className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex h-[86svh] md:h-[95dvh] items-end justify-center md:translate-x-[6%] will-change-transform"
          >
            <div
              className="relative h-full w-full max-w-[540px] md:max-w-[780px]"
              style={{
                maskImage:
                  "linear-gradient(to right, transparent 0%, black 19%, black 81%, transparent 100%)",
                WebkitMaskImage:
                  "linear-gradient(to right, transparent 0%, black 19%, black 81%, transparent 100%)",
              }}
            >
              {/* Inner vertical feather so the top edge melts invisibly into the dark studio backdrop */}
              <div
                className="relative h-full w-full"
                style={{
                  maskImage:
                    "linear-gradient(to bottom, transparent 0%, black 14%, black 100%)",
                  WebkitMaskImage:
                    "linear-gradient(to bottom, transparent 0%, black 14%, black 100%)",
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={portraitSrc}
                  alt={`${title} ${accentTitle ?? ""}`.trim()}
                  loading="eager"
                  fetchPriority="high"
                  className="h-full w-full object-cover object-top"
                />
              </div>
            </div>
          </div>

          {/* Subtle bottom readability scrim so bottom-left typography pops on mobile & desktop */}
          <div
            data-parallax-layer="4"
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 z-30 h-44 bg-gradient-to-t from-[var(--color-obsidian-espresso)] via-[#101010]/65 to-transparent will-change-transform"
          />

          {/* Layer 3 — Crisp bottom-left salon name lockup (NO cluttered buttons or paragraphs) */}
          <div
            data-parallax-layer="3"
            className="pointer-events-none absolute inset-x-0 bottom-8 md:bottom-12 z-40 will-change-transform"
          >
            <div className="mx-auto max-w-[1440px] px-5 sm:px-10 lg:px-16">
              <h1
                data-parallax-title-in
                className="font-display font-black uppercase text-[clamp(2.4rem,5.8vw,5.4rem)] leading-[0.89] tracking-[-0.04em] text-warm-white max-w-[11ch]"
              >
                <span className="block">{title}</span>
                {accentTitle ? (
                  <span className="block text-[var(--color-signal-terracotta)]">
                    {accentTitle}
                  </span>
                ) : null}
              </h1>
            </div>
          </div>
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
