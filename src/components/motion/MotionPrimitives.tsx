"use client";

import { useRef } from "react";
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

  useGSAP(() => {
    const mm = gsap.matchMedia();
    mm.add(
      { reduceMotion: "(prefers-reduced-motion: reduce)" },
      (context) => {
        if (context.conditions?.reduceMotion || !railRef.current) return;
        gsap.set(railRef.current, { scaleX: 0, transformOrigin: "left center" });
        gsap.to(railRef.current, {
          scaleX: 1,
          ease: "none",
          scrollTrigger: {
            start: 0,
            end: "max",
            scrub: 0.2,
          },
        });
      },
    );
    return () => mm.revert();
  });

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-0 z-50 h-[2px] bg-transparent"
    >
      <div
        ref={railRef}
        className="h-full w-full bg-caramel/85"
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

          // Gentle scroll-linked lift on the editorial architecture stage
          const parallaxEl = rootRef.current?.querySelector("[data-parallax-stage]");
          if (parallaxEl && context.conditions?.isDesktop) {
            gsap.to(parallaxEl, {
              y: -28,
              ease: "none",
              scrollTrigger: {
                trigger: parallaxEl,
                start: "top 85%",
                end: "bottom top",
                scrub: 0.6,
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
