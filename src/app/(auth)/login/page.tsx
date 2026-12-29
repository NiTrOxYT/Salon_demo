import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Shield } from "lucide-react";
import { isDatabaseConfigured } from "@/lib/db/pool";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = {
  title: "Staff Login",
};

interface LoginPageProps {
  searchParams: Promise<{ next?: string; setup?: string }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const setupRequired = !isDatabaseConfigured() || params.setup === "required";

  return (
    <div className="w-full rounded-[var(--radius-outer)] border border-warm-white/12 bg-[var(--color-obsidian-espresso)] p-7 sm:p-8 shadow-[0_24px_64px_rgba(0,0,0,0.65)]">
      <div className="mb-3 flex items-center justify-start">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-soft-oat/75 hover:text-warm-white transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Back home</span>
        </Link>
      </div>

      <div className="flex flex-col items-center text-center">
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-warm-white/16 bg-[#0E0B09]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/salon-mark-light.webp"
            alt="Salon workspace"
            width={28}
            height={28}
            className="h-7 w-7 object-contain"
          />
        </div>

        <h1 className="font-display text-[24px] font-semibold tracking-[-0.03em] text-warm-white">
          Staff login
        </h1>
        <p className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-[var(--color-signal-terracotta)]/40 bg-[var(--color-signal-terracotta)]/14 px-3 py-1 text-[12px] font-semibold text-[#F4B293]">
          <Shield className="h-3.5 w-3.5" aria-hidden="true" />
          <span>For staff login only</span>
        </p>
        <p className="mt-2.5 text-[13.5px] leading-relaxed text-soft-oat/65 max-w-[30ch]">
          Use your assigned team email and password to access the salon
          workspace.
        </p>
      </div>

      <div className="mt-6">
        <LoginForm
          nextPath={params.next ?? "/dashboard"}
          setupRequired={setupRequired}
        />
      </div>

      <div className="mt-6 h-px w-full bg-warm-white/10" />

      <p className="mt-5 text-center text-[13px] text-soft-oat/65">
        Booking an appointment?{" "}
        <Link
          href="/account/login?next=/booking"
          className="font-semibold text-warm-white hover:text-[var(--color-signal-terracotta)] transition-colors"
        >
          Customer login
        </Link>
      </p>
    </div>
  );
}
