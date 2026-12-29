"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  ArrowUpRight,
  Eye,
  EyeOff,
  Loader2,
} from "lucide-react";
import {
  customerRegisterAction,
  customerSignInAction,
} from "@/lib/auth/customer-auth.actions";
import type { ActionResult } from "@/types/common.types";

const VERTEX_SHADER = `#version 300 es
precision highp float;
uniform vec2 u_resolution;
out vec2 fragCoord;
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
  fragCoord = p * u_resolution;
  fragCoord.y = u_resolution.y - fragCoord.y;
}`;

const FRAGMENT_SHADER = `#version 300 es
precision highp float;
in vec2 fragCoord;

uniform float u_time;
uniform float u_total_size;
uniform float u_dot_size;
uniform vec2 u_resolution;

out vec4 fragColor;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

void main() {
  vec3 bg = vec3(0.055, 0.043, 0.035); // #0E0B09

  vec2 st = fragCoord.xy;
  st.x -= abs(floor((mod(u_resolution.x, u_total_size) - u_dot_size) * 0.5));
  st.y -= abs(floor((mod(u_resolution.y, u_total_size) - u_dot_size) * 0.5));

  float inBounds = step(0.0, st.x) * step(0.0, st.y);
  vec2 cell = floor(st / u_total_size);
  vec2 local = fract(st / u_total_size);

  float dotMask = (1.0 - step(u_dot_size / u_total_size, local.x))
                * (1.0 - step(u_dot_size / u_total_size, local.y));

  float showOffset = hash(cell);
  float phase = floor((u_time * 0.35) + showOffset * 6.0);
  float rand = hash(cell + vec2(phase * 1.37, phase * 2.13));

  float alpha = 0.20;
  if (rand > 0.90) alpha = 0.95;
  else if (rand > 0.65) alpha = 0.68;
  else if (rand > 0.35) alpha = 0.42;

  // Radial intro wave from center
  vec2 centerGrid = (u_resolution * 0.5) / u_total_size;
  float dist = distance(centerGrid, cell);
  float intro = dist * 0.012 + showOffset * 0.14;
  float revealed = step(intro, u_time * 1.4);
  float shimmer = 1.0 + 0.35 * (1.0 - step(intro + 0.16, u_time * 1.4));

  float opacity = inBounds * dotMask * alpha * revealed * shimmer;

  // Soft ivory dots with warm terracotta highlights
  vec3 ivory = vec3(0.94, 0.90, 0.84);
  vec3 terracotta = vec3(0.86, 0.44, 0.27);
  vec3 dotColor = showOffset > 0.86 ? terracotta : ivory;

  fragColor = vec4(mix(bg, dotColor, clamp(opacity, 0.0, 1.0)), 1.0);
}`;

function compileShader(
  gl: WebGL2RenderingContext,
  type: number,
  source: string,
): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

/** Lightweight Canvas 2D fallback so animated dots still render if WebGL2 is unavailable. */
function startCanvas2DFallback(
  canvas: HTMLCanvasElement,
  reducedMotion: boolean,
): () => void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return () => {};

  const cellSize = 12;
  const dotSize = 3.2;
  let width = 1;
  let height = 1;
  let rafId = 0;
  let active = true;
  const start = performance.now();

  const hash2 = (x: number, y: number) => {
    const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
    return s - Math.floor(s);
  };

  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.max(1, Math.round(width * dpr));
    canvas.height = Math.max(1, Math.round(height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  const draw = (t: number) => {
    ctx.fillStyle = "#0E0B09";
    ctx.fillRect(0, 0, width, height);
    const cols = Math.ceil(width / cellSize);
    const rows = Math.ceil(height / cellSize);
    const cx = cols * 0.5;
    const cy = rows * 0.5;

    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const showOffset = hash2(x, y);
        const dist = Math.hypot(x - cx, y - cy);
        const intro = dist * 0.012 + showOffset * 0.14;
        if (t * 1.4 < intro) continue;

        const phase = Math.floor(t * 0.35 + showOffset * 6);
        const rand = hash2(x + phase * 1.37, y + phase * 2.13);
        const alpha =
          rand > 0.9 ? 0.9 : rand > 0.65 ? 0.62 : rand > 0.35 ? 0.36 : 0.16;

        ctx.fillStyle =
          showOffset > 0.86
            ? `rgba(219, 112, 69, ${alpha})`
            : `rgba(240, 230, 214, ${alpha})`;
        ctx.fillRect(x * cellSize, y * cellSize, dotSize, dotSize);
      }
    }
  };

  resize();
  window.addEventListener("resize", resize, { passive: true });

  if (reducedMotion) {
    draw(12);
    return () => window.removeEventListener("resize", resize);
  }

  const loop = () => {
    if (!active) return;
    draw((performance.now() - start) / 1000);
    rafId = requestAnimationFrame(loop);
  };
  rafId = requestAnimationFrame(loop);

  return () => {
    active = false;
    cancelAnimationFrame(rafId);
    window.removeEventListener("resize", resize);
  };
}

const initialState: ActionResult = { success: false };

export interface ModernLoginSignupProps {
  salonSlug: string;
  salonName: string;
  nextPath: string;
  defaultMode?: "login" | "register";
}

export function DotMatrixBackdrop() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    const gl = canvas.getContext("webgl2", {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: "default",
    });

    if (!gl) {
      return startCanvas2DFallback(canvas, reducedMotion);
    }

    const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    if (!vs || !fs) {
      if (vs) gl.deleteShader(vs);
      if (fs) gl.deleteShader(fs);
      return;
    }

    const program = gl.createProgram();
    if (!program) {
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      return;
    }
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    gl.deleteShader(vs);
    gl.deleteShader(fs);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      return;
    }

    gl.useProgram(program);

    const uTime = gl.getUniformLocation(program, "u_time");
    const uResolution = gl.getUniformLocation(program, "u_resolution");
    const uTotalSize = gl.getUniformLocation(program, "u_total_size");
    const uDotSize = gl.getUniformLocation(program, "u_dot_size");

    // Empty VAO required by strict WebGL2 drivers (Safari / Metal) even with gl_VertexID
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const w = Math.max(1, Math.round(window.innerWidth * dpr));
      const h = Math.max(1, Math.round(window.innerHeight * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      gl.viewport(0, 0, w, h);
      gl.uniform2f(uResolution, w, h);
      gl.uniform1f(uTotalSize, 12.0 * dpr);
      gl.uniform1f(uDotSize, 3.4 * dpr);
    };

    resize();
    window.addEventListener("resize", resize, { passive: true });

    if (reducedMotion) {
      gl.uniform1f(uTime, 12.0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      return () => {
        window.removeEventListener("resize", resize);
        gl.deleteVertexArray(vao);
        gl.deleteProgram(program);
      };
    }

    const start = performance.now();
    let rafId = 0;
    let active = true;

    const render = () => {
      if (!active) return;
      gl.uniform1f(uTime, (performance.now() - start) / 1000.0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      rafId = requestAnimationFrame(render);
    };
    rafId = requestAnimationFrame(render);

    return () => {
      active = false;
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      gl.deleteVertexArray(vao);
      gl.deleteProgram(program);
    };
  }, []);

  return (
    <>
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 h-full w-full"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[1]"
        style={{
          background:
            "radial-gradient(circle at center, rgba(14,11,9,0.82) 0%, rgba(14,11,9,0.38) 42%, rgba(14,11,9,0.0) 80%)",
        }}
      />
    </>
  );
}

export function ModernLoginSignup({
  salonSlug,
  salonName,
  nextPath,
  defaultMode = "login",
}: ModernLoginSignupProps) {
  const [isLogin, setIsLogin] = useState(defaultMode !== "register");
  const [showPassword, setShowPassword] = useState(false);

  const [loginState, loginAction, loginPending] = useActionState(
    customerSignInAction,
    initialState,
  );
  const [registerState, registerAction, registerPending] = useActionState(
    customerRegisterAction,
    initialState,
  );

  const activeError = isLogin ? loginState.error : registerState.error;

  const inputClass =
    "h-11 w-full rounded-[var(--radius-control)] border border-warm-white/16 bg-[#0E0B09] px-3.5 text-[max(1rem,0.875rem)] sm:text-[13.5px] text-warm-white placeholder:text-soft-oat/40 transition-[border-color] duration-150 focus:border-[var(--color-signal-terracotta)] focus:outline-none";

  return (
    <div className="relative min-h-dvh w-full flex items-center justify-center overflow-hidden bg-[#0E0B09] text-warm-white px-4 py-10">
      <DotMatrixBackdrop />

      {/* Centered Obsidian Card */}
      <div className="relative z-[2] w-full max-w-[404px] rounded-[var(--radius-outer)] border border-warm-white/12 bg-[var(--color-obsidian-espresso)] p-7 sm:p-8 shadow-[0_24px_64px_rgba(0,0,0,0.65)]">
        <div className="mb-3 flex items-center justify-start">
          <Link
            href={nextPath.startsWith("/booking") ? "/booking" : "/"}
            className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-soft-oat/75 hover:text-warm-white transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{nextPath.startsWith("/booking") ? "Back to booking" : "Back home"}</span>
          </Link>
        </div>

        <div className="flex flex-col items-center text-center">
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-warm-white/16 bg-[#0E0B09]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/salon-mark-light.webp"
              alt={salonName}
              width={28}
              height={28}
              className="h-7 w-7 object-contain"
            />
          </div>

          <h1 className="font-display text-[24px] font-semibold tracking-[-0.03em] text-warm-white">
            {isLogin ? "Sign in to account" : "Create your account"}
          </h1>
          <p className="mt-1.5 text-[13.5px] leading-relaxed text-soft-oat/65 max-w-[30ch]">
            {isLogin
              ? `Access your bookings and points at ${salonName}.`
              : "Faster checkout, visit history, and loyalty points."}
          </p>
        </div>

        {activeError ? (
          <div
            role="alert"
            className="mt-5 flex gap-2.5 rounded-[var(--radius-control)] border border-[#E7C0B8]/35 bg-danger/20 px-3.5 py-2.5 text-[12.5px] text-[#FFD9D2]"
          >
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{activeError}</span>
          </div>
        ) : null}

        {isLogin ? (
          <form action={loginAction} className="mt-6 space-y-3">
            <input type="hidden" name="salon_slug" value={salonSlug} />
            <input type="hidden" name="next" value={nextPath} />

            <div>
              <label htmlFor="ml-identifier" className="sr-only">
                Phone number or email
              </label>
              <input
                id="ml-identifier"
                name="identifier"
                type="text"
                autoComplete="username"
                autoCapitalize="none"
                placeholder="Phone number or email"
                required
                className={inputClass}
              />
            </div>

            <div className="relative">
              <label htmlFor="ml-password" className="sr-only">
                Password
              </label>
              <input
                id="ml-password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                placeholder="Password"
                minLength={6}
                required
                className={`${inputClass} pr-11`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-pressed={showPassword}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-soft-oat/55 hover:text-warm-white cursor-pointer"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>

            <button
              type="submit"
              disabled={loginPending}
              className="group mt-1 inline-flex h-11 w-full items-center justify-center gap-2 rounded-[var(--radius-control)] bg-[var(--color-signal-terracotta)] px-5 text-[13.5px] font-semibold text-warm-white hover:bg-[var(--color-signal-terracotta-hover)] disabled:opacity-50 transition-colors cursor-pointer"
            >
              {loginPending ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : null}
              <span>Sign in</span>
              {!loginPending ? (
                <ArrowUpRight
                  className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                  aria-hidden="true"
                />
              ) : null}
            </button>
          </form>
        ) : (
          <form action={registerAction} className="mt-6 space-y-3">
            <input type="hidden" name="salon_slug" value={salonSlug} />
            <input type="hidden" name="next" value={nextPath} />

            <div>
              <label htmlFor="mr-name" className="sr-only">
                Full name
              </label>
              <input
                id="mr-name"
                name="full_name"
                type="text"
                autoComplete="name"
                placeholder="Full name"
                required
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="mr-phone" className="sr-only">
                Phone number
              </label>
              <input
                id="mr-phone"
                name="phone"
                type="tel"
                autoComplete="tel"
                placeholder="Phone number (+91 98000 00000)"
                required
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="mr-email" className="sr-only">
                Email (optional)
              </label>
              <input
                id="mr-email"
                name="email"
                type="email"
                autoComplete="email"
                placeholder="Email (optional)"
                className={inputClass}
              />
            </div>

            <div className="relative">
              <label htmlFor="mr-password" className="sr-only">
                Create password
              </label>
              <input
                id="mr-password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                placeholder="Create password (8+ characters)"
                minLength={8}
                required
                className={`${inputClass} pr-11`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-pressed={showPassword}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-soft-oat/55 hover:text-warm-white cursor-pointer"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>

            <button
              type="submit"
              disabled={registerPending}
              className="group mt-1 inline-flex h-11 w-full items-center justify-center gap-2 rounded-[var(--radius-control)] bg-[var(--color-signal-terracotta)] px-5 text-[13.5px] font-semibold text-warm-white hover:bg-[var(--color-signal-terracotta-hover)] disabled:opacity-50 transition-colors cursor-pointer"
            >
              {registerPending ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : null}
              <span>Create account</span>
              {!registerPending ? (
                <ArrowUpRight
                  className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                  aria-hidden="true"
                />
              ) : null}
            </button>
          </form>
        )}

        <div className="mt-6 h-px w-full bg-warm-white/10" />

        <div className="mt-5 text-center text-[13px] text-soft-oat/65">
          {isLogin ? (
            <>
              Don&apos;t have an account?{" "}
              <button
                type="button"
                onClick={() => setIsLogin(false)}
                className="font-semibold text-warm-white hover:text-[var(--color-signal-terracotta)] transition-colors cursor-pointer"
              >
                Sign up
              </button>
            </>
          ) : (
            <>
              Already have an account?{" "}
              <button
                type="button"
                onClick={() => setIsLogin(true)}
                className="font-semibold text-warm-white hover:text-[var(--color-signal-terracotta)] transition-colors cursor-pointer"
              >
                Sign in
              </button>
            </>
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-[12px] text-soft-oat/55">
          <span>
            Booking once?{" "}
            <Link
              href="/booking"
              className="text-soft-oat/85 underline underline-offset-4 hover:text-warm-white transition-colors"
            >
              Continue as guest
            </Link>
          </span>
          <Link
            href="/login"
            className="text-soft-oat/55 hover:text-warm-white transition-colors"
          >
            Staff sign in
          </Link>
        </div>
      </div>
    </div>
  );
}
