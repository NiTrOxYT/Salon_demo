"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { AlertCircle, ArrowUpRight, Eye, EyeOff, Loader2 } from "lucide-react";
import { signInAction } from "@/lib/auth/auth.actions";
import type { ActionResult } from "@/types/common.types";

const initialState: ActionResult = { success: false };

interface LoginFormProps {
  nextPath?: string;
  setupRequired?: boolean;
}

const inputClass =
  "h-11 w-full rounded-[var(--radius-control)] border border-warm-white/16 bg-[#0E0B09] px-3.5 text-[max(1rem,0.875rem)] sm:text-[13.5px] text-warm-white placeholder:text-soft-oat/40 transition-[border-color] duration-150 focus:border-[var(--color-signal-terracotta)] focus:outline-none";

export function LoginForm({
  nextPath = "/dashboard",
  setupRequired = false,
}: LoginFormProps) {
  const [state, formAction, isPending] = useActionState(
    signInAction,
    initialState,
  );
  const [showPassword, setShowPassword] = useState(false);

  return (
    <form action={formAction} className="space-y-3" noValidate={false}>
      <input type="hidden" name="next" value={nextPath} />

      {setupRequired ? (
        <div
          role="status"
          className="flex gap-2.5 rounded-[var(--radius-control)] border border-[#EAD4B0]/35 bg-[#704A1A]/25 px-3.5 py-2.5 text-[12.5px] text-[#F5DEB3] leading-relaxed"
        >
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>
            <strong>PostgreSQL not connected yet.</strong> Set{" "}
            <code className="font-mono text-[11px] bg-warm-white/10 px-1 rounded">
              DATABASE_URL
            </code>{" "}
            in{" "}
            <code className="font-mono text-[11px] bg-warm-white/10 px-1 rounded">
              .env
            </code>{" "}
            to enable sign-in.
          </span>
        </div>
      ) : null}

      {state.error ? (
        <div
          role="alert"
          className="flex gap-2.5 rounded-[var(--radius-control)] border border-[#E7C0B8]/35 bg-danger/20 px-3.5 py-2.5 text-[12.5px] text-[#FFD9D2]"
        >
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{state.error}</span>
        </div>
      ) : null}

      <div>
        <label htmlFor="email" className="sr-only">
          Work email address
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="username"
          spellCheck={false}
          autoCapitalize="none"
          enterKeyHint="next"
          placeholder="Staff email address"
          required
          aria-invalid={Boolean(state.fieldErrors?.email)}
          className={inputClass}
        />
        {state.fieldErrors?.email ? (
          <p className="mt-1 text-xs text-[#FFD9D2]">
            {state.fieldErrors.email[0]}
          </p>
        ) : null}
      </div>

      <div>
        <div className="relative">
          <label htmlFor="password" className="sr-only">
            Password
          </label>
          <input
            id="password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            enterKeyHint="done"
            placeholder="Password"
            minLength={6}
            required
            aria-invalid={Boolean(state.fieldErrors?.password)}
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
        {state.fieldErrors?.password ? (
          <p className="mt-1 text-xs text-[#FFD9D2]">
            {state.fieldErrors.password[0]}
          </p>
        ) : null}
        <div className="mt-2 flex justify-end">
          <Link
            href="/forgot-password"
            className="text-[12px] font-medium text-soft-oat/65 hover:text-warm-white transition-colors"
          >
            Forgot password?
          </Link>
        </div>
      </div>

      <button
        type="submit"
        disabled={isPending}
        className="group mt-1 inline-flex h-11 w-full items-center justify-center gap-2 rounded-[var(--radius-control)] bg-[var(--color-signal-terracotta)] px-5 text-[13.5px] font-semibold text-warm-white hover:bg-[var(--color-signal-terracotta-hover)] disabled:opacity-50 transition-colors cursor-pointer"
      >
        {isPending ? (
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        ) : null}
        <span>Sign in to workspace</span>
        {!isPending ? (
          <ArrowUpRight
            className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
            aria-hidden="true"
          />
        ) : null}
      </button>
    </form>
  );
}
