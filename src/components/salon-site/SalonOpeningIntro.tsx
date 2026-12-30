"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import { StrokeText } from "@/components/ui/StrokeText";
import { RotatingText } from "@/components/ui/RotatingText";

interface SalonOpeningIntroProps {
  /** Live Salon display name from Admin Settings */
  salonName: string;
}

const SARCASTIC_WORDS = ["drama.", "regrets.", "bangs.", "frizz.", "excuses."];

// Matched directly to the landing hero studio ash gradient (#151515 midtone)
const HERO_ASH_RGB: [number, number, number] = [21 / 255, 21 / 255, 21 / 255];

// Plays once per full page load in this tab; skipped on SPA back-navigation to `/`
let hasPlayedIntro = false;
const INTRO_HOLD_MS = 5000;
const REVEAL_DURATION_MS = 1250;

const VERT =
  "attribute vec2 aPos; void main(){ gl_Position = vec4(aPos, 0.0, 1.0); }";

/**
 * Rising-hill gradient reveal shader (no scroll required):
 * - Above the rising crest (t = 0): solid landing-page ash (#151515).
 * - Glowing edge band (0 < t < 1): warm terracotta crest with subtle film grain.
 * - Inside the dome (t -> 1): smoothly turns transparent to unveil the live hero.
 */
const FRAG = `
precision highp float;
uniform vec2 uRes;
uniform float uP;
uniform vec3 uCol[5];
uniform float uAmp;
uniform float uWidth;
uniform float uCenter;
uniform float uBand;
uniform float uGrain;
float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
vec3 ramp(float t){
  float seg = t * 4.0;
  vec3 c = uCol[0];
  c = mix(c, uCol[1], clamp(seg, 0.0, 1.0));
  c = mix(c, uCol[2], clamp(seg - 1.0, 0.0, 1.0));
  c = mix(c, uCol[3], clamp(seg - 2.0, 0.0, 1.0));
  c = mix(c, uCol[4], clamp(seg - 3.0, 0.0, 1.0));
  return c;
}
void main(){
  vec2 uv = gl_FragCoord.xy / uRes;
  float p = clamp(uP, 0.0, 1.0);
  float g = clamp(p / 0.5, 0.0, 1.0);
  float grow = 1.0 - (1.0 - g) * (1.0 - g);
  float rise = p * p * (3.0 - 2.0 * p);
  rise = pow(rise, 1.25);
  float aspect = uRes.x / max(uRes.y, 1.0);
  float w = uWidth * clamp(1.6 / aspect, 1.0, 1.9);
  float a = (uv.x - uCenter) / max(w, 0.01);
  float bell = exp(-a * a);
  float edge = rise * (1.0 + uBand + 0.08) + uAmp * grow * bell;
  float t = clamp((edge - uv.y) / max(uBand, 0.001), 0.0, 1.0);
  t = t * t * (3.0 - 2.0 * t);
  vec3 col = ramp(t);
  col += (hash(gl_FragCoord.xy + fract(uP * 97.0)) - 0.5) * (uGrain / 255.0);
  float alpha = 1.0 - smoothstep(0.58, 1.0, t);
  gl_FragColor = vec4(col * alpha, alpha);
}
`;

interface GLRevealState {
  gl: WebGLRenderingContext;
  prog: WebGLProgram;
  vs: WebGLShader;
  fs: WebGLShader;
  buf: WebGLBuffer;
  uRes: WebGLUniformLocation | null;
  uP: WebGLUniformLocation | null;
  uCol: WebGLUniformLocation | null;
  uAmp: WebGLUniformLocation | null;
  uWidth: WebGLUniformLocation | null;
  uCenter: WebGLUniformLocation | null;
  uBand: WebGLUniformLocation | null;
  uGrain: WebGLUniformLocation | null;
}

function compileShader(gl: WebGLRenderingContext, type: number, src: string) {
  const sh = gl.createShader(type);
  if (!sh) return null;
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    gl.deleteShader(sh);
    return null;
  }
  return sh;
}

function initRevealGL(canvas: HTMLCanvasElement): GLRevealState | null {
  const gl = canvas.getContext("webgl", {
    antialias: false,
    alpha: true,
    premultipliedAlpha: true,
  });
  if (!gl) return null;
  const vs = compileShader(gl, gl.VERTEX_SHADER, VERT);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAG);
  const prog = vs && fs ? gl.createProgram() : null;
  if (!vs || !fs || !prog) return null;

  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog);

  const buf = gl.createBuffer();
  if (!buf) return null;
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 3, -1, -1, 3]),
    gl.STATIC_DRAW,
  );
  const loc = gl.getAttribLocation(prog, "aPos");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

  return {
    gl,
    prog,
    vs,
    fs,
    buf,
    uRes: gl.getUniformLocation(prog, "uRes"),
    uP: gl.getUniformLocation(prog, "uP"),
    uCol: gl.getUniformLocation(prog, "uCol"),
    uAmp: gl.getUniformLocation(prog, "uAmp"),
    uWidth: gl.getUniformLocation(prog, "uWidth"),
    uCenter: gl.getUniformLocation(prog, "uCenter"),
    uBand: gl.getUniformLocation(prog, "uBand"),
    uGrain: gl.getUniformLocation(prog, "uGrain"),
  };
}

function disposeRevealGL(state: GLRevealState) {
  const { gl, prog, vs, fs, buf } = state;
  if (gl.isContextLost()) return;
  gl.useProgram(null);
  gl.detachShader(prog, vs);
  gl.detachShader(prog, fs);
  gl.deleteProgram(prog);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  gl.deleteBuffer(buf);
}

const REVEAL_COLORS = new Float32Array([
  ...HERO_ASH_RGB,
  94 / 255, 42 / 255, 27 / 255, // #5E2A1B deep ember
  176 / 255, 96 / 255, 63 / 255, // #B0603F warm rust
  226 / 255, 90 / 255, 43 / 255, // #E25A2B signal terracotta
  241 / 255, 227 / 255, 220 / 255, // #F1E3DC warm glow edge
]);

export function SalonOpeningIntro({ salonName }: SalonOpeningIntroProps) {
  const overlayRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fallbackBgRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const skipRef = useRef<HTMLButtonElement>(null);
  const glRef = useRef<GLRevealState | null>(null);
  const revealRafRef = useRef(0);
  const exitingRef = useRef(false);
  const startedRef = useRef(false);

  const [mounted, setMounted] = useState(() => !hasPlayedIntro);

  const drawFrame = useCallback((progress: number) => {
    const state = glRef.current;
    const canvas = canvasRef.current;
    if (!state || !canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const w = Math.max(1, Math.round(canvas.clientWidth * dpr));
    const h = Math.max(1, Math.round(canvas.clientHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const { gl } = state;
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(state.uRes, w, h);
    gl.uniform1f(state.uP, progress);
    gl.uniform3fv(state.uCol, REVEAL_COLORS);
    gl.uniform1f(state.uAmp, 0.58);
    gl.uniform1f(state.uWidth, 0.34);
    gl.uniform1f(state.uCenter, 0.5);
    gl.uniform1f(state.uBand, 0.42);
    gl.uniform1f(state.uGrain, 4.0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }, []);

  const dismiss = useCallback(() => {
    if (exitingRef.current) return;
    exitingRef.current = true;
    hasPlayedIntro = true;

    if (overlayRef.current) {
      overlayRef.current.style.pointerEvents = "none";
    }
    if (skipRef.current) {
      gsap.to(skipRef.current, { opacity: 0, duration: 0.25, ease: "power1.out" });
    }
    if (barRef.current) {
      gsap.to(barRef.current, { opacity: 0, duration: 0.25, ease: "power1.out" });
    }
    if (contentRef.current) {
      gsap.to(contentRef.current, {
        y: -24,
        opacity: 0,
        filter: "blur(6px)",
        duration: 0.42,
        ease: "power2.in",
      });
    }

    // Fallback fade when WebGL is unavailable
    if (!glRef.current) {
      if (fallbackBgRef.current) {
        gsap.to(fallbackBgRef.current, {
          opacity: 0,
          duration: 0.75,
          ease: "power2.inOut",
          onComplete: () => {
            document.documentElement.style.overflow = "";
            setMounted(false);
          },
        });
      } else {
        document.documentElement.style.overflow = "";
        setMounted(false);
      }
      return;
    }

    // Animated rising-hill WebGL reveal (zero scroll)
    const startTime = performance.now();
    const step = (now: number) => {
      const raw = Math.min(1, (now - startTime) / REVEAL_DURATION_MS);
      const eased =
        raw < 0.5 ? 2 * raw * raw : 1 - Math.pow(-2 * raw + 2, 2) / 2;
      drawFrame(eased);
      if (raw < 1) {
        revealRafRef.current = requestAnimationFrame(step);
      } else {
        document.documentElement.style.overflow = "";
        setMounted(false);
      }
    };
    revealRafRef.current = requestAnimationFrame(step);
  }, [drawFrame]);

  useEffect(() => {
    if (!mounted) return undefined;

    const reduced = window.matchMedia?.(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    if (reduced || (hasPlayedIntro && !startedRef.current)) {
      hasPlayedIntro = true;
      const t = setTimeout(() => setMounted(false), 0);
      return () => clearTimeout(t);
    }

    startedRef.current = true;
    hasPlayedIntro = true;
    const prevOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "clip";

    const canvas = canvasRef.current;
    if (canvas) {
      const glState = initRevealGL(canvas);
      glRef.current = glState;
      if (glState) {
        if (fallbackBgRef.current) fallbackBgRef.current.style.opacity = "0";
        drawFrame(0);
      }
    }

    const onResize = () => {
      if (glRef.current && !exitingRef.current) drawFrame(0);
    };
    window.addEventListener("resize", onResize);

    const barTween = barRef.current
      ? gsap.fromTo(
          barRef.current,
          { scaleX: 0 },
          { scaleX: 1, duration: INTRO_HOLD_MS / 1000, ease: "none" },
        )
      : null;

    const timer = window.setTimeout(dismiss, INTRO_HOLD_MS);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") dismiss();
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("keydown", onKeyDown);
      if (revealRafRef.current) cancelAnimationFrame(revealRafRef.current);
      barTween?.kill();
      if (glRef.current) {
        disposeRevealGL(glRef.current);
        glRef.current = null;
      }
      document.documentElement.style.overflow = prevOverflow;
    };
  }, [mounted, dismiss, drawFrame]);

  if (!mounted) return null;

  return (
    <div
      ref={overlayRef}
      role="dialog"
      aria-modal="true"
      aria-label={`Welcome to ${salonName}`}
      className="fixed inset-0 z-[90] flex h-dvh w-full flex-col items-center justify-center overflow-hidden px-5 sm:px-10"
    >
      {/* Solid landing-page ash fallback before WebGL attaches or when unavailable */}
      <div
        ref={fallbackBgRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[#151515]"
      />

      {/* WebGL rising-hill gradient reveal canvas (solid #151515 at rest -> glowing hill unveil) */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 block h-full w-full"
      />

      <div
        ref={contentRef}
        className="relative z-10 flex w-full max-w-[min(92vw,1080px)] flex-col items-center justify-center gap-6 sm:gap-8 text-center will-change-transform"
      >
        <StrokeText
          text={salonName}
          strokeColor="#E25A2B"
          fillColor="#E2DDD5"
          strokeStyle="solid"
          strokeWidth={1.6}
          drawDuration={1.35}
          fillDelay={0.14}
          stagger={0.04}
          ease="power2.out"
          trigger="mount"
          fillMode="wipe"
          wipeFrom="bottom"
          fontFamily="var(--font-display)"
          fontSize={120}
          fontWeight={700}
          letterSpacing={-3}
          hoverRedraw={false}
          shadow={false}
          shineAfterFill
          shineColor="#FFFFFF"
        />

        <div className="inline-flex flex-nowrap items-center justify-center gap-2 sm:gap-2.5 whitespace-nowrap px-2">
          <span className="font-display text-[clamp(1.1rem,3.4vw,1.75rem)] font-semibold tracking-[-0.025em] text-warm-white">
            Less
          </span>
          <RotatingText
            texts={SARCASTIC_WORDS}
            effect="slide"
            direction="up"
            highlight
            highlightColor="#E25A2B"
            staggerFrom="last"
            staggerDuration={0.025}
            rotationInterval={1500}
            animatePresenceMode="wait"
            splitLevelClassName="overflow-hidden pb-0.5"
            mainClassName="font-display text-[clamp(1.1rem,3.4vw,1.75rem)] font-bold tracking-[-0.025em] text-warm-white rounded-[var(--radius-chip)]"
          />
        </div>
      </div>

      {/* Skip control */}
      <button
        ref={skipRef}
        type="button"
        onClick={dismiss}
        className="absolute right-5 bottom-6 sm:right-10 sm:bottom-8 z-10 rounded-full border border-warm-white/20 px-3.5 py-1.5 text-[12px] font-medium text-soft-oat/75 hover:border-warm-white/55 hover:text-warm-white transition-colors cursor-pointer"
      >
        Skip
      </button>

      {/* Hairline progress bar */}
      <div
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 z-10 h-[2px] bg-warm-white/10"
      >
        <div
          ref={barRef}
          className="h-full w-full origin-left scale-x-0 bg-[var(--color-signal-terracotta)] will-change-transform"
        />
      </div>
    </div>
  );
}
