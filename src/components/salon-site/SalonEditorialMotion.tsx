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
 * crisp batched reveals, direct 1:1 image parallax, and kinetic banner drift on desktop and mobile.
 */
export function SalonEditorialMotion({
  children,
}: {
  children: React.ReactNode;
}) {
  const scopeRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      ScrollTrigger.config({ ignoreMobileResize: true });

      const mm = gsap.matchMedia();
      mm.add(
        {
          reduceMotion: "(prefers-reduced-motion: reduce)",
          isDesktop: "(min-width: 768px)",
        },
        (context) => {
          if (context.conditions?.reduceMotion) return;

          const isDesktop = Boolean(context.conditions?.isDesktop);
          // Direct 1:1 scrub on mobile touch keeps transforms locked to native 120Hz scrolling
          const scrubAmount = isDesktop ? 0.45 : true;

          ScrollTrigger.batch("[data-editorial-reveal]", {
            start: "top 94%",
            once: true,
            interval: 0.06,
            batchMax: 6,
            onEnter: (batch) => {
              gsap.fromTo(
                batch,
                { opacity: 0.12, y: 26 },
                {
                  opacity: 1,
                  y: 0,
                  duration: 0.6,
                  stagger: 0.06,
                  ease: "power3.out",
                  force3D: true,
                  clearProps: "transform,opacity",
                },
              );
            },
          });

          // Kinetic horizontal drift on the full-bleed dark EXPERIENCE strip (desktop + mobile)
          const track = scopeRef.current?.querySelector("[data-marquee-track]");
          if (track) {
            gsap.fromTo(
              track,
              { xPercent: isDesktop ? -4 : -10 },
              {
                xPercent: isDesktop ? 5 : 6,
                ease: "none",
                force3D: true,
                scrollTrigger: {
                  trigger: track.parentElement ?? track,
                  start: "top bottom",
                  end: "bottom top",
                  scrub: scrubAmount,
                  invalidateOnRefresh: true,
                },
              },
            );
          }

          // Smooth image parallax inside Our Space (desktop + mobile)
          const imgs = scopeRef.current?.querySelectorAll("[data-parallax-img]");
          imgs?.forEach((img) => {
            gsap.fromTo(
              img,
              { yPercent: isDesktop ? -7 : -10 },
              {
                yPercent: isDesktop ? 7 : 10,
                ease: "none",
                force3D: true,
                scrollTrigger: {
                  trigger: img.parentElement ?? img,
                  start: "top bottom",
                  end: "bottom top",
                  scrub: scrubAmount,
                  invalidateOnRefresh: true,
                },
              },
            );
          });

          const onLoad = () => ScrollTrigger.refresh();
          const onTouch = () => ScrollTrigger.update();
          window.addEventListener("load", onLoad, { once: true });
          window.addEventListener("touchmove", onTouch, { passive: true });
          const timer = window.setTimeout(onLoad, 400);

          return () => {
            window.removeEventListener("load", onLoad);
            window.removeEventListener("touchmove", onTouch);
            window.clearTimeout(timer);
          };
        },
        scopeRef,
      );

      return () => mm.revert();
    },
    { scope: scopeRef },
  );

  return <div ref={scopeRef}>{children}</div>;
}
