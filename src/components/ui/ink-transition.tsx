"use client";

import { useEffect, useImperativeHandle, useRef, type Ref } from "react";

export type InkTransitionHandle = {
  /**
   * Floods the screen with ink from a point, runs swap (change the page there, await it if it's async), then
   * opens a hole through the ink from the middle of the screen. Resolves once the screen is clear.
   */
  run: (
    swap: () => void | Promise<void>,
    options?: { x?: number; y?: number },
  ) => Promise<void>;
};

type Props = {
  ref?: Ref<InkTransitionHandle>;
  /** The ink's colour. */
  color?: string;
  /** Milliseconds for the flood, and again for the clearing. */
  duration?: number;
  /** How ragged the edge is, 0 (a clean circle) to 1. */
  ragged?: number;
  className?: string;
};

const easeInOut = (t: number) =>
  t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
const easeIn = (t: number) => t ** 2.2;

/**
 * A page transition in ink. From the point you clicked a blot spreads with a ragged, bleeding edge,
 * throwing a few drops ahead of it until the screen is flooded; the page changes underneath,
 * and a ragged hole opens through the ink from the middle of the screen until it's gone.
 */
export function InkTransition({
  ref,
  color = "#14100E",
  duration = 520,
  ragged = 0.6,
  className = "",
}: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const busy = useRef(false);

  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const fit = () => {
      const dpr = Math.min(1.5, window.devicePixelRatio || 1);
      el.width = Math.round(window.innerWidth * dpr);
      el.height = Math.round(window.innerHeight * dpr);
    };
    fit();
    window.addEventListener("resize", fit, { passive: true });
    return () => window.removeEventListener("resize", fit);
  }, []);

  useImperativeHandle(ref, () => ({
    run: async (swap, options = {}) => {
      if (busy.current) return;
      const el = canvas.current;
      const ctx = el?.getContext("2d");
      const reduced = window.matchMedia(
        "(prefers-reduced-motion: reduce)",
      ).matches;

      if (!el || !ctx || reduced) {
        await swap();
        return;
      }

      busy.current = true;
      const dpr = el.width / Math.max(1, window.innerWidth);
      const w = el.width;
      const h = el.height;
      const ox = (options.x ?? window.innerWidth / 2) * dpr;
      const oy = (options.y ?? window.innerHeight / 2) * dpr;
      const reach = (x: number, y: number) =>
        Math.max(
          ...[0, w].flatMap((cx) =>
            [0, h].map((cy) => Math.hypot(cx - x, cy - y)),
          ),
        );

      const waves = Array.from({ length: 6 }, (_, i) => ({
        k: 3 + i * 2 + Math.floor(Math.random() * 3),
        p: Math.random() * 6.28,
        a: (0.11 / (i + 1)) * ragged,
        s: (Math.random() - 0.5) * 3,
      }));

      const blot = (x: number, y: number, r: number, t: number) => {
        ctx.beginPath();
        const steps = 84;
        for (let i = 0; i <= steps; i++) {
          const a = (i / steps) * Math.PI * 2;
          let m = 1;
          for (const wv of waves) {
            m += Math.sin(a * wv.k + wv.p + t * wv.s) * wv.a;
          }
          const rr = Math.max(0, r * m);
          if (i === 0) ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
          else ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
        }
        ctx.closePath();
        ctx.fill();
      };

      const drops = Array.from({ length: 7 }, () => ({
        a: Math.random() * Math.PI * 2,
        d: 0.25 + Math.random() * 0.45,
        r: 0.02 + Math.random() * 0.035,
      }));

      const tween = (ms: number, draw: (t: number) => void) =>
        new Promise<void>((done) => {
          const start = performance.now();
          const frame = (now: number) => {
            const t = Math.min(1, (now - start) / ms);
            draw(t);
            if (t < 1) requestAnimationFrame(frame);
            else done();
          };
          requestAnimationFrame(frame);
        });

      try {
        el.style.visibility = "visible";
        el.style.pointerEvents = "auto";
        const full = reach(ox, oy) * 1.35;

        await tween(duration, (t) => {
          ctx.clearRect(0, 0, w, h);
          ctx.fillStyle = color;
          const r = easeIn(t) * full;
          blot(ox, oy, r, t * 2);
          for (const d of drops) {
            const grow = Math.min(1, t * 2.2);
            blot(
              ox + Math.cos(d.a) * d.d * full * 0.6,
              oy + Math.sin(d.a) * d.d * full * 0.6,
              d.r * full * grow * (0.4 + t),
              t * 3 + d.a,
            );
          }
        });

        ctx.fillStyle = color;
        ctx.fillRect(0, 0, w, h);
        await swap();

        waves.forEach((wv) => {
          wv.p = Math.random() * 6.28;
        });
        const cx = w / 2;
        const cy = h / 2;
        const open = reach(cx, cy) * 1.35;

        await tween(duration * 1.08, (t) => {
          ctx.globalCompositeOperation = "source-over";
          ctx.clearRect(0, 0, w, h);
          ctx.fillStyle = color;
          ctx.fillRect(0, 0, w, h);
          ctx.globalCompositeOperation = "destination-out";
          blot(cx, cy, easeInOut(t) * open, t * 2);
          ctx.globalCompositeOperation = "source-over";
        });
      } finally {
        ctx.globalCompositeOperation = "source-over";
        ctx.clearRect(0, 0, w, h);
        el.style.visibility = "hidden";
        el.style.pointerEvents = "";
        busy.current = false;
      }
    },
  }));

  return (
    <canvas
      ref={canvas}
      aria-hidden="true"
      className={`pointer-events-none fixed inset-0 z-[100] size-full ${className}`}
      style={{ visibility: "hidden" }}
    />
  );
}

export default InkTransition;
