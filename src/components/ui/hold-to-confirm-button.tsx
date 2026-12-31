"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils/cn";

interface HoldToConfirmButtonProps {
  onConfirm: () => void | Promise<void>;
  children: React.ReactNode;
  holdingLabel?: string;
  durationMs?: number;
  disabled?: boolean;
  busy?: boolean;
  variant?: "solid" | "subtle";
  size?: "sm" | "md";
  className?: string;
  title?: string;
  ariaLabel?: string;
}

/**
 * Press-and-hold destructive action button to prevent accidental taps.
 * Animates a GPU-composited scaleX fill bar via rAF without re-rendering per frame.
 */
export function HoldToConfirmButton({
  onConfirm,
  children,
  holdingLabel = "Keep holding…",
  durationMs = 1100,
  disabled = false,
  busy = false,
  variant = "solid",
  size = "md",
  className,
  title = "Press and hold to confirm",
  ariaLabel,
}: HoldToConfirmButtonProps) {
  const [holding, setHolding] = useState(false);
  const fillRef = useRef<HTMLSpanElement>(null);
  const rafRef = useRef<number | null>(null);
  const startRef = useRef<number>(0);
  const firedRef = useRef(false);

  function setProgress(ratio: number) {
    if (fillRef.current) {
      fillRef.current.style.transform = `scaleX(${Math.max(0, Math.min(1, ratio))})`;
    }
  }

  function cancelHold() {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    setHolding(false);
    setProgress(0);
  }

  function startHold() {
    if (disabled || busy) return;
    firedRef.current = false;
    setHolding(true);
    startRef.current = performance.now();

    const tick = (now: number) => {
      const elapsed = now - startRef.current;
      const ratio = Math.min(1, elapsed / durationMs);
      setProgress(ratio);

      if (ratio >= 1) {
        if (!firedRef.current) {
          firedRef.current = true;
          cancelHold();
          void onConfirm();
        }
        return;
      }
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
  }

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  const isSolid = variant === "solid";

  return (
    <button
      type="button"
      disabled={disabled || busy}
      aria-label={ariaLabel}
      title={title}
      onPointerDown={(e) => {
        if (e.button !== 0 && e.pointerType === "mouse") return;
        e.currentTarget.setPointerCapture?.(e.pointerId);
        startHold();
      }}
      onPointerUp={cancelHold}
      onPointerCancel={cancelHold}
      onPointerLeave={cancelHold}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => {
        if ((e.key === " " || e.key === "Enter") && !e.repeat) {
          e.preventDefault();
          startHold();
        }
      }}
      onKeyUp={(e) => {
        if (e.key === " " || e.key === "Enter") {
          cancelHold();
        }
      }}
      className={cn(
        "relative inline-flex items-center justify-center gap-1.5 overflow-hidden rounded-[var(--radius-control)] font-semibold select-none touch-none transition-[background-color,color,border-color,opacity] duration-150 cursor-pointer disabled:cursor-not-allowed disabled:opacity-55",
        size === "sm" ? "h-7 px-2.5 text-[11.5px]" : "h-10 px-4 text-[13px]",
        isSolid
          ? "border border-[#C93B2B] bg-[#A62D1F]/10 text-[#9B291C] hover:bg-[#A62D1F]/15"
          : "border border-[#E7C0B8] bg-warm-white text-danger hover:bg-danger-soft/60",
        className,
      )}
    >
      <span
        ref={fillRef}
        aria-hidden="true"
        style={{ transform: "scaleX(0)", transformOrigin: "left center" }}
        className="pointer-events-none absolute inset-0 bg-[#C93B2B]"
      />
      <span
        className={cn(
          "relative z-10 inline-flex items-center gap-1.5 whitespace-nowrap transition-colors duration-100",
          holding && "text-warm-white",
        )}
      >
        {busy ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
        ) : null}
        {holding ? holdingLabel : children}
      </span>
    </button>
  );
}
