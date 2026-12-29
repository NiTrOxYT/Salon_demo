"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";

// Register plugins once on client module evaluation (no SSR execution)
if (typeof window !== "undefined") {
  gsap.registerPlugin(useGSAP, ScrollTrigger);
}

/**
 * Slim top hairline scroll progress indicator driven solely by compositor `scaleX`.
 */
export function ScrollProgressRail() {
  const railRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = railRef.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const isFinePointer = window.matchMedia(
      "(hover: hover) and (pointer: fine)",
    ).matches;
    let rafId = 0;
    let current = 0;
    let target = 0;

    const readProgress = () => {
      const scrollY =
        window.scrollY ||
        window.pageYOffset ||
        document.documentElement.scrollTop ||
        document.body.scrollTop ||
        0;
      const maxScroll = Math.max(
        1,
        document.documentElement.scrollHeight -
          (window.innerHeight || document.documentElement.clientHeight || 0),
      );
      target = Math.min(1, Math.max(0, scrollY / maxScroll));
    };

    const tick = () => {
      rafId = 0;
      readProgress();
      if (!isFinePointer) {
        current = target;
        el.style.transform = `scaleX(${current.toFixed(4)})`;
        return;
      }
      current += (target - current) * 0.25;
      if (Math.abs(target - current) < 0.001) current = target;
      el.style.transform = `scaleX(${current.toFixed(4)})`;
      if (Math.abs(target - current) >= 0.001) {
        rafId = requestAnimationFrame(tick);
      }
    };

    const schedule = () => {
      if (!rafId) rafId = requestAnimationFrame(tick);
    };

    readProgress();
    current = target;
    el.style.transform = `scaleX(${current.toFixed(4)})`;

    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });

    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-0 z-50 h-[2px] bg-transparent"
    >
      <div
        ref={railRef}
        className="h-full w-full origin-left bg-caramel/85"
        style={{ willChange: "transform", transform: "scaleX(0)" }}
      />
    </div>
  );
}

/**
 * Choreographed entrance + scroll-linked parallax for the marketing/entry page.
 * Elements stay visible with JS off or reduced motion enabled.
 */
export function LandingMotionWrapper({
  children,
}: {
  children: React.ReactNode;
}) {
  const rootRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(
        {
          reduceMotion: "(prefers-reduced-motion: reduce)",
          isDesktop: "(min-width: 768px)",
        },
        (context) => {
          if (context.conditions?.reduceMotion) return;

          // Hero entrance (compositor-only, fast & silky)
          gsap.from("[data-hero-item]", {
            autoAlpha: 0,
            y: context.conditions?.isDesktop ? 20 : 12,
            duration: 0.65,
            stagger: 0.075,
            ease: "power3.out",
            clearProps: "transform,visibility,opacity",
          });

          // Gentle scroll-linked lift on the editorial architecture stage (desktop + mobile)
          const parallaxEl = rootRef.current?.querySelector("[data-parallax-stage]");
          if (parallaxEl) {
            gsap.to(parallaxEl, {
              y: context.conditions?.isDesktop ? -28 : -16,
              ease: "none",
              scrollTrigger: {
                trigger: parallaxEl,
                start: "top 85%",
                end: "bottom top",
                scrub: context.conditions?.isDesktop ? 0.6 : true,
              },
            });
          }

          // Batched scroll reveals for below-the-fold sections (zero jitter)
          ScrollTrigger.batch("[data-reveal]", {
            start: "top 90%",
            once: true,
            interval: 0.08,
            batchMax: 6,
            onEnter: (batch) => {
              gsap.fromTo(
                batch,
                { autoAlpha: 0, y: 18 },
                {
                  autoAlpha: 1,
                  y: 0,
                  duration: 0.55,
                  stagger: 0.06,
                  ease: "power3.out",
                  clearProps: "transform,visibility,opacity",
                },
              );
            },
          });
        },
        rootRef,
      );

      return () => mm.revert();
    },
    { scope: rootRef },
  );

  return <div ref={rootRef}>{children}</div>;
}

/**
 * Restrained, instant-feeling page transition for workspace routes.
 * Clears transform cleanly so fixed/sticky children and print styles are unaffected.
 */
export function WorkspaceMotion({
  children,
  routeKey,
}: {
  children: React.ReactNode;
  routeKey: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(
        { reduceMotion: "(prefers-reduced-motion: reduce)" },
        (context) => {
          if (context.conditions?.reduceMotion || !containerRef.current) return;
          gsap.fromTo(
            containerRef.current,
            { autoAlpha: 0.01, y: 10 },
            {
              autoAlpha: 1,
              y: 0,
              duration: 0.34,
              ease: "power2.out",
              clearProps: "transform,visibility,opacity",
            },
          );
        },
        containerRef,
      );
      return () => mm.revert();
    },
    { dependencies: [routeKey], scope: containerRef, revertOnUpdate: true },
  );

  return (
    <div ref={containerRef} className="min-w-0">
      {children}
    </div>
  );
}
