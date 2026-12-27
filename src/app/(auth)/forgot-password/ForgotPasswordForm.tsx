"use client";

import { useActionState } from "react";
import Link from "next/link";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { requestPasswordResetAction } from "@/lib/auth/auth.actions";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import type { ActionResult } from "@/types/common.types";

const initialState: ActionResult = { success: false };

export function ForgotPasswordForm() {
  const [state, formAction, isPending] = useActionState(
    requestPasswordResetAction,
    initialState,
  );

  if (state.success) {
    return (
      <div
        role="status"
        className="space-y-4 rounded-xl border border-[#CFD8C2] bg-success-soft p-4 text-sm text-[#435036]"
      >
        <div className="flex gap-2.5">
          <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
          <p>
            If an account exists for that email address, we have sent a password
            recovery link. Please check your inbox.
          </p>
        </div>
        <Link
          href="/login"
          className="inline-block text-xs font-semibold text-deep-espresso underline"
        >
          Back to sign in
        </Link>
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-4">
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
        <Label htmlFor="reset-email">
          Work email address <span aria-hidden="true">*</span>
        </Label>
        <Input
          id="reset-email"
          name="email"
          type="email"
          autoComplete="username"
          spellCheck={false}
          autoCapitalize="none"
          placeholder="owner@yoursalon.com"
          required
        />
      </div>

      <Button type="submit" size="lg" className="w-full" disabled={isPending}>
        {isPending ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            Sending reset link…
          </>
        ) : (
          "Send Reset Link"
        )}
      </Button>
    </form>
  );
}
