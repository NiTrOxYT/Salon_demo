"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Home } from "lucide-react";

type StickFigure = {
  top?: string;
  bottom?: string;
  src: string;
  transform?: string;
  speedX: number;
  speedRotation?: number;
};

const STICK_FIGURES: StickFigure[] = [
  {
    top: "0%",
    src: "/icons/not-found-1.svg",
    transform: "rotateZ(-90deg)",
    speedX: 1500,
  },
  {
    top: "10%",
    src: "/icons/not-found-2.svg",
    speedX: 3000,
    speedRotation: 2000,
  },
  {
    top: "20%",
    src: "/icons/not-found-3.svg",
    speedX: 5000,
    speedRotation: 1000,
  },
  {
    top: "25%",
    src: "/icons/not-found-1.svg",
    speedX: 2500,
    speedRotation: 1500,
  },
  {
    top: "35%",
    src: "/icons/not-found-1.svg",
    speedX: 2000,
    speedRotation: 300,
  },
  {
    bottom: "5%",
    src: "/icons/not-found-4.svg",
    speedX: 0,
  },
];

interface Circulo {
  x: number;
  y: number;
  size: number;
}

export function NotFoundPage() {
  return (
    <div className="relative flex min-h-dvh w-full items-center justify-center overflow-hidden bg-[var(--color-obsidian-espresso)]">
      <CircleAnimation />
      <CharactersAnimation />
      <MessageDisplay />
    </div>
  );
}

function MessageDisplay() {
  const router = useRouter();
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const timer = setTimeout(() => setIsVisible(true), reduced ? 0 : 1100);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div className="relative z-20 flex w-[92%] max-w-xl flex-col items-center justify-center px-4 text-center">
      <div
        className={`flex w-full flex-col items-center rounded-[var(--radius-outer)] px-6 py-10 transition-opacity duration-500 motion-reduce:transition-none ${
          isVisible ? "opacity-100" : "opacity-0 pointer-events-none"
        }`}
        style={{
          background:
            "radial-gradient(circle at center, rgba(246,242,235,0.96) 0%, rgba(246,242,235,0.82) 60%, rgba(246,242,235,0) 100%)",
        }}
      >
        <p className="font-display text-[clamp(1.7rem,3.5vw,2.2rem)] font-semibold tracking-[-0.03em] text-[var(--color-obsidian-espresso)]">
          Page not found
        </p>
        <h1 className="font-display text-[clamp(4.5rem,14vw,7rem)] font-extrabold leading-[0.92] tracking-[-0.05em] text-[var(--color-obsidian-espresso)] tabular-nums my-2">
          404
        </h1>
        <p className="mt-2 max-w-[38ch] text-[15px] leading-[1.6] text-muted-coffee">
          The page you are looking for may have moved, been removed, or is
          temporarily unavailable.
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
          <button
            type="button"
            onClick={() => router.back()}
            className="group inline-flex h-11 items-center gap-2 rounded-[var(--radius-control)] border border-[var(--color-obsidian-espresso)] bg-[var(--color-alabaster)] px-5 text-[13.5px] font-semibold text-[var(--color-obsidian-espresso)] transition-[background-color,color,transform] duration-200 hover:bg-[var(--color-obsidian-espresso)] hover:text-warm-white active:scale-[0.98] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-signal-terracotta)]"
          >
            <ArrowLeft
              className="h-4 w-4 transition-transform duration-200 group-hover:-translate-x-0.5"
              aria-hidden="true"
            />
            <span>Go back</span>
          </button>
          <Link
            href="/"
            className="group inline-flex h-11 items-center gap-2 rounded-[var(--radius-control)] bg-[var(--color-signal-terracotta)] px-5 text-[13.5px] font-semibold text-warm-white transition-[background-color,transform] duration-200 hover:bg-[var(--color-signal-terracotta-hover)] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-obsidian-espresso)]"
          >
            <Home className="h-4 w-4" aria-hidden="true" />
            <span>Go home</span>
          </Link>
        </div>
      </div>
    </div>
  );
}

function CharactersAnimation() {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const animations: Animation[] = [];
    container.innerHTML = "";

    STICK_FIGURES.forEach((figure, index) => {
      if (reduced && index !== 5) return;

      const stick = document.createElement("img");
      stick.src = figure.src;
      stick.alt = "";
      stick.setAttribute("aria-hidden", "true");
      stick.style.position = "absolute";
      stick.style.width = "18%";
      stick.style.height = "18%";
      stick.style.maxWidth = "160px";
      stick.style.objectFit = "contain";
      stick.style.pointerEvents = "none";

      if (figure.top) stick.style.top = figure.top;
      if (figure.bottom) stick.style.bottom = figure.bottom;
      if (figure.transform) stick.style.transform = figure.transform;
      if (index === 5) {
        stick.style.left = "8%";
      }

      container.appendChild(stick);

      if (reduced || index === 5) return;

      animations.push(
        stick.animate([{ left: "100%" }, { left: "-20%" }], {
          duration: figure.speedX,
          easing: "linear",
          fill: "forwards",
        }),
      );

      if (index !== 0 && figure.speedRotation) {
        animations.push(
          stick.animate(
            [{ transform: "rotate(0deg)" }, { transform: "rotate(-360deg)" }],
            {
              duration: figure.speedRotation,
              iterations: Infinity,
              easing: "linear",
            },
          ),
        );
      }
    });

    return () => {
      animations.forEach((a) => a.cancel());
      container.innerHTML = "";
    };
  }, []);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-10 overflow-hidden"
    />
  );
}

function CircleAnimation() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext("2d");
    if (!context) return;

    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    let rafId = 0;
    let timer = 0;
    let circles: Circulo[] = [];

    const resizeAndInit = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.max(1, Math.round(window.innerWidth * dpr));
      canvas.height = Math.max(1, Math.round(window.innerHeight * dpr));
      timer = 0;
      circles = Array.from({ length: 340 }, () => ({
        x:
          Math.random() * (canvas.width * 3 - canvas.width * 1.15) +
          canvas.width * 1.15,
        y: Math.random() * (canvas.height * 1.4) - canvas.height * 0.2,
        size: canvas.width / 1000,
      }));
    };

    const draw = () => {
      timer++;
      const distanceX = canvas.width / 80;
      const growthRate = canvas.width / 900;

      context.clearRect(0, 0, canvas.width, canvas.height);
      context.fillStyle = "#F6F2EB";

      for (const c of circles) {
        if (timer < 70) {
          c.x -= distanceX;
          c.size += growthRate;
        } else if (timer < 420) {
          c.x -= distanceX * 0.02;
          c.size += growthRate * 0.18;
        }
        context.beginPath();
        context.arc(c.x, c.y, c.size, 0, Math.PI * 2);
        context.fill();
      }

      if (timer < 420) {
        rafId = requestAnimationFrame(draw);
      }
    };

    resizeAndInit();

    if (reduced) {
      context.fillStyle = "#F6F2EB";
      context.fillRect(0, 0, canvas.width, canvas.height);
      return;
    }

    draw();

    const handleResize = () => {
      cancelAnimationFrame(rafId);
      resizeAndInit();
      draw();
    };
    window.addEventListener("resize", handleResize, { passive: true });

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", handleResize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 h-full w-full"
    />
  );
}

export default NotFoundPage;
