"use client";

import { useEffect, useRef } from "react";

const EASE_OUT_EXPO = "cubic-bezier(0.22, 1, 0.36, 1)";

/**
 * Unified, mobile-native scroll choreography below the parallax hero:
 * - IntersectionObserver reveals for [data-editorial-reveal] (zero stale ScrollTrigger offsets)
 * - Single passive scroll + touchmove + rAF loop driving [data-marquee-track],
 *   [data-parallax-img], and [data-parallax-subtle] identically on desktop and mobile.
 * Strictly honors prefers-reduced-motion and sleeps at 0% CPU when settled.
 */
export function SalonEditorialMotion({
  children,
}: {
  children: React.ReactNode;
}) {
  const scopeRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const scope = scopeRef.current;
    if (!scope) return;

    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    if (reduceMotion) return;

    const isDesktop = window.matchMedia("(min-width: 768px)").matches;
    const isFinePointer = window.matchMedia(
      "(hover: hover) and (pointer: fine)",
    ).matches;
    // Direct 1:1 tracking on touch devices eliminates Android scroll-behind lag/jitter
    const lerpFactor = isFinePointer ? 0.24 : 1;

    // 1. Reveals via IntersectionObserver (never misses elements on iOS Safari flicks)
    const reveals = Array.from(
      scope.querySelectorAll<HTMLElement>("[data-editorial-reveal]"),
    );
    const revealed = new WeakSet<HTMLElement>();

    const showElement = (el: HTMLElement, delayMs: number) => {
      if (revealed.has(el)) return;
      revealed.add(el);
      el.style.transition = `opacity 680ms ${EASE_OUT_EXPO} ${delayMs}ms, transform 720ms ${EASE_OUT_EXPO} ${delayMs}ms`;
      el.style.opacity = "1";
      el.style.transform = "translate3d(0, 0, 0)";
      window.setTimeout(() => {
        el.style.willChange = "auto";
        el.style.transition = "";
      }, 820 + delayMs);
    };

    const vhInit =
      window.innerHeight || document.documentElement.clientHeight || 800;
    const pendingReveals: HTMLElement[] = [];
    // Batch ALL reads first before writing any inline style
    const revealTops = reveals.map((el) => el.getBoundingClientRect().top);

    for (let i = 0; i < reveals.length; i++) {
      const el = reveals[i]!;
      const top = revealTops[i] ?? 0;
      if (top < vhInit * 0.96) {
        revealed.add(el);
        continue;
      }
      el.style.opacity = "0";
      el.style.transform = `translate3d(0, ${isDesktop ? 30 : 24}px, 0)`;
      el.style.willChange = "opacity, transform";
      pendingReveals.push(el);
    }

    let io: IntersectionObserver | null = null;
    if (pendingReveals.length > 0 && typeof IntersectionObserver !== "undefined") {
      io = new IntersectionObserver(
        (entries) => {
          let batchIdx = 0;
          for (const entry of entries) {
            if (!entry.isIntersecting) continue;
            const el = entry.target as HTMLElement;
            io?.unobserve(el);
            showElement(el, Math.min(batchIdx * 65, 260));
            batchIdx += 1;
          }
        },
        { threshold: 0.06, rootMargin: "0px 0px -4% 0px" },
      );
      pendingReveals.forEach((el) => io?.observe(el));
    } else {
      pendingReveals.forEach((el) => showElement(el, 0));
    }

    // 2. Continuous live-geometry rAF loop for marquee + parallax images
    const track = scope.querySelector<HTMLElement>("[data-marquee-track]");
    const band = track?.parentElement ?? null;

    interface ParallaxNode {
      el: HTMLElement;
      trigger: HTMLElement;
      rangePercent: number;
      baseScale: number;
      current: number;
      target: number;
    }

    const parallaxNodes: ParallaxNode[] = [];
    scope
      .querySelectorAll<HTMLElement>("[data-parallax-img]")
      .forEach((el) => {
        const trigger = el.parentElement;
        if (!trigger) return;
        parallaxNodes.push({
          el,
          trigger,
          rangePercent: isDesktop ? 7 : 8,
          baseScale: 1.18,
          current: 0,
          target: 0,
        });
      });

    scope
      .querySelectorAll<HTMLElement>("[data-parallax-subtle]")
      .forEach((el) => {
        const trigger = el.parentElement;
        if (!trigger) return;
        parallaxNodes.push({
          el,
          trigger,
          rangePercent: isDesktop ? 3.5 : 4,
          baseScale: 1,
          current: 0,
          target: 0,
        });
      });

    let marqueeCurrentX = 0;
    let marqueeTargetX = 0;
    let rafId = 0;

    const computeTargets = () => {
      const vh =
        window.innerHeight || document.documentElement.clientHeight || 1;
      let anyNear = false;

      // Batch ALL reads first so Android Chrome never interleaves read/write layout thrashing
      const bandRect = track && band ? band.getBoundingClientRect() : null;
      const trackScrollW = track && band ? track.scrollWidth : 0;
      const bandClientW = track && band ? band.clientWidth : 0;
      const nodeRects = parallaxNodes.map((n) => n.trigger.getBoundingClientRect());

      if (track && band && bandRect) {
        const progress = Math.min(
          1,
          Math.max(0, (vh - bandRect.top) / (vh + bandRect.height)),
        );
        const overflow = Math.max(0, trackScrollW - bandClientW);
        const maxTravel = Math.max(overflow, window.innerWidth * 0.28);
        const startX = isDesktop ? maxTravel * 0.08 : 0;
        const endX = -maxTravel;
        marqueeTargetX = startX + (endX - startX) * progress;
        if (bandRect.bottom > -vh * 0.5 && bandRect.top < vh * 1.5) anyNear = true;
      }

      for (let i = 0; i < parallaxNodes.length; i++) {
        const node = parallaxNodes[i];
        const rect = nodeRects[i];
        if (!node || !rect) continue;
        const progress = Math.min(
          1,
          Math.max(0, (vh - rect.top) / (vh + rect.height)),
        );
        node.target = (progress * 2 - 1) * node.rangePercent;
        if (rect.bottom > -vh * 0.3 && rect.top < vh * 1.3) anyNear = true;
      }

      return anyNear;
    };

    const applyTransforms = (snap: boolean) => {
      let keepGoing = false;

      if (track && band) {
        marqueeCurrentX = snap
          ? marqueeTargetX
          : marqueeCurrentX + (marqueeTargetX - marqueeCurrentX) * lerpFactor;
        if (Math.abs(marqueeTargetX - marqueeCurrentX) < 0.25) {
          marqueeCurrentX = marqueeTargetX;
        } else {
          keepGoing = true;
        }
        track.style.transform = `translate3d(${marqueeCurrentX.toFixed(2)}px, 0, 0)`;
      }

      for (const node of parallaxNodes) {
        node.current = snap
          ? node.target
          : node.current + (node.target - node.current) * lerpFactor;
        if (Math.abs(node.target - node.current) < 0.04) {
          node.current = node.target;
        } else {
          keepGoing = true;
        }
        const scale = node.baseScale !== 1 ? ` scale(${node.baseScale})` : "";
        node.el.style.transform = `translate3d(0, ${node.current.toFixed(2)}%, 0)${scale}`;
      }

      return keepGoing;
    };

    const tick = () => {
      rafId = 0;
      // Read ALL layout values BEFORE writing any transforms or transitions
      const near = computeTargets();
      const toShow: HTMLElement[] = [];
      if (pendingReveals.length > 0) {
        const vh =
          window.innerHeight || document.documentElement.clientHeight || 800;
        for (const el of pendingReveals) {
          if (revealed.has(el)) continue;
          if (el.getBoundingClientRect().top < vh * 0.94) {
            toShow.push(el);
          }
        }
      }

      const moving = applyTransforms(false);
      for (const el of toShow) {
        io?.unobserve(el);
        showElement(el, 0);
      }

      if (near && moving) {
        rafId = requestAnimationFrame(tick);
      }
    };

    const schedule = () => {
      if (!rafId) rafId = requestAnimationFrame(tick);
    };

    // Defer initial read/write into next animation frame so mount never thrashes sibling GSAP hooks
    schedule();

    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });
    window.addEventListener("load", schedule, { once: true });
    document.fonts?.ready.then(schedule).catch(() => {});

    return () => {
      io?.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      window.removeEventListener("load", schedule);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, []);

  return <div ref={scopeRef}>{children}</div>;
}
