"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { AlertCircle, Eye, EyeOff, Loader2 } from "lucide-react";
import { signInAction } from "@/lib/auth/auth.actions";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import type { ActionResult } from "@/types/common.types";

const initialState: ActionResult = { success: false };

interface LoginFormProps {
  nextPath?: string;
  setupRequired?: boolean;
}

export function LoginForm({ nextPath = "/dashboard", setupRequired = false }: LoginFormProps) {
  const [state, formAction, isPending] = useActionState(
    signInAction,
    initialState,
  );
  const [showPassword, setShowPassword] = useState(false);

  return (
    <form action={formAction} className="space-y-4" noValidate={false}>
      <input type="hidden" name="next" value={nextPath} />

      {setupRequired ? (
        <div
          role="status"
          className="flex gap-2.5 rounded-xl border border-[#EAD4B0] bg-warning-soft px-3.5 py-3 text-xs text-[#704A1A] leading-relaxed"
        >
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>
            <strong>PostgreSQL not connected yet.</strong> Set{" "}
            <code className="font-mono text-[11px] bg-warm-white/80 px-1 rounded">
              DATABASE_URL
            </code>{" "}
            in{" "}
            <code className="font-mono text-[11px] bg-warm-white/80 px-1 rounded">
              .env
            </code>{" "}
            (or start the Docker Compose stack) to enable sign-in.
          </span>
        </div>
      ) : null}

      {state.error ? (
        <div
          role="alert"
          className="flex gap-2.5 rounded-xl border border-[#E7C0B8] bg-danger-soft px-3.5 py-3 text-xs text-danger"
        >
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{state.error}</span>
        </div>
      ) : null}

      <div>
        <Label htmlFor="email">
          Email address <span aria-hidden="true">*</span>
        </Label>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="username"
          spellCheck={false}
          autoCapitalize="none"
          enterKeyHint="next"
          placeholder="owner@yoursalon.com"
          required
          aria-invalid={Boolean(state.fieldErrors?.email)}
        />
        {state.fieldErrors?.email ? (
          <p className="mt-1 text-xs text-danger">
            {state.fieldErrors.email[0]}
          </p>
        ) : null}
      </div>

      <div>
        <div className="flex items-center justify-between mb-1.5">
          <Label htmlFor="password" className="mb-0">
            Password <span aria-hidden="true">*</span>
          </Label>
          <Link
            href="/forgot-password"
            className="text-xs font-medium text-caramel hover:underline"
          >
            Forgot password?
          </Link>
        </div>
        <div className="relative">
          <Input
            id="password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            enterKeyHint="done"
            minLength={6}
            required
            className="pr-11"
            aria-invalid={Boolean(state.fieldErrors?.password)}
          />
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-pressed={showPassword}
            aria-label={showPassword ? "Hide password" : "Show password"}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-muted-coffee hover:bg-soft-oat hover:text-deep-espresso cursor-pointer"
          >
            {showPassword ? (
              <EyeOff className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Eye className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
        {state.fieldErrors?.password ? (
          <p className="mt-1 text-xs text-danger">
            {state.fieldErrors.password[0]}
          </p>
        ) : null}
      </div>

      <Button
        type="submit"
        size="lg"
        className="w-full mt-2"
        disabled={isPending}
      >
        {isPending ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            Signing in…
          </>
        ) : (
          "Sign In"
        )}
      </Button>
    </form>
  );
}
