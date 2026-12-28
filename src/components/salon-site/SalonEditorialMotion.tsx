"use client";

import { useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";

if (typeof window !== "undefined") {
  gsap.registerPlugin(useGSAP, ScrollTrigger);
}

/**
 * Scroll-driven editorial choreography below the parallax hero:
 * batched entrance reveals, subtle image parallax, and kinetic banner drift.
 */
export function SalonEditorialMotion({
  children,
}: {
  children: React.ReactNode;
}) {
  const scopeRef = useRef<HTMLDivElement>(null);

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

          ScrollTrigger.batch("[data-editorial-reveal]", {
            start: "top 90%",
            once: true,
            interval: 0.08,
            batchMax: 6,
            onEnter: (batch) => {
              gsap.fromTo(
                batch,
                { autoAlpha: 0, y: 22 },
                {
                  autoAlpha: 1,
                  y: 0,
                  duration: 0.65,
                  stagger: 0.07,
                  ease: "power3.out",
                  clearProps: "transform,visibility,opacity",
                },
              );
            },
          });

          // Kinetic horizontal drift on the full-bleed dark EXPERIENCE strip
          const track = scopeRef.current?.querySelector("[data-marquee-track]");
          if (track && context.conditions?.isDesktop) {
            gsap.fromTo(
              track,
              { xPercent: -3 },
              {
                xPercent: 4,
                ease: "none",
                scrollTrigger: {
                  trigger: track.parentElement ?? track,
                  start: "top bottom",
                  end: "bottom top",
                  scrub: 0.6,
                },
              },
            );
          }

          if (context.conditions?.isDesktop) {
            const imgs = scopeRef.current?.querySelectorAll("[data-parallax-img]");
            imgs?.forEach((img) => {
              gsap.fromTo(
                img,
                { yPercent: -5 },
                {
                  yPercent: 5,
                  ease: "none",
                  scrollTrigger: {
                    trigger: img.parentElement ?? img,
                    start: "top bottom",
                    end: "bottom top",
                    scrub: 0.7,
                  },
                },
              );
            });
          }
        },
        scopeRef,
      );

      return () => mm.revert();
    },
    { scope: scopeRef },
  );

  return <div ref={scopeRef}>{children}</div>;
}
