"use client";

import { useEffect, useRef, useState } from "react";
import { ShinyText } from "@/components/ui/ShinyText";

interface FooterWordmarkProps {
  text: string;
}

const BASE_PX = 120;

/**
 * Scales the salon wordmark dynamically to fit the exact container width on a
 * single line across every mobile and desktop viewport, with a sweeping ShinyText sheen.
 */
export function FooterWordmark({ text }: FooterWordmarkProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const probeRef = useRef<HTMLSpanElement>(null);
  const [fontSize, setFontSize] = useState<number>(80);

  useEffect(() => {
    const container = containerRef.current;
    const probe = probeRef.current;
    if (!container || !probe) return;

    const fit = () => {
      const containerWidth = container.clientWidth;
      const probeWidth = probe.getBoundingClientRect().width;
      if (containerWidth <= 0 || probeWidth <= 0) return;
      const next = Math.min(
        180,
        Math.max(18, (BASE_PX * containerWidth) / probeWidth * 0.99),
      );
      setFontSize(Math.floor(next * 10) / 10);
    };

    fit();
    document.fonts?.ready?.then(fit).catch(() => {});

    const ro =
      typeof ResizeObserver !== "undefined" ? new ResizeObserver(fit) : null;
    ro?.observe(container);
    return () => ro?.disconnect();
  }, [text]);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="relative mt-14 mb-8 w-full select-none overflow-hidden text-center sm:mt-20 sm:mb-10"
    >
      {/* Hidden measurement clone at constant BASE_PX for exact single-line ratio */}
      <span
        ref={probeRef}
        className="pointer-events-none invisible absolute left-0 top-0 whitespace-nowrap font-black uppercase leading-[0.88] tracking-[-0.04em]"
        style={{
          fontSize: `${BASE_PX}px`,
          fontFamily: "var(--font-wordmark)",
          fontVariationSettings: '"wdth" 92',
        }}
      >
        {text}
      </span>

      <ShinyText
        text={text}
        color="rgba(255, 253, 248, 0.14)"
        shineColor="#F4E6DB"
        speed={3.2}
        delay={1.0}
        angle={115}
        shineWidth={40}
        softness={0.85}
        trigger="loop"
        className="whitespace-nowrap font-black uppercase leading-[0.88] tracking-[-0.04em]"
        style={{
          fontSize: `${fontSize}px`,
          fontFamily: "var(--font-wordmark)",
          fontVariationSettings: '"wdth" 92',
        }}
      />
    </div>
  );
}
