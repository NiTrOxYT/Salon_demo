import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getPublicSalon } from "@/lib/db/public-salon";
import { getCustomerSession } from "@/lib/auth/customer-session";
import { ModernLoginSignup } from "@/components/ui/modern-login-signup";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Customer Login",
};

interface CustomerLoginPageProps {
  searchParams: Promise<{ next?: string; mode?: string }>;
}

export default async function CustomerLoginPage({
  searchParams,
}: CustomerLoginPageProps) {
  const params = await searchParams;
  const nextPath =
    params.next && params.next.startsWith("/") && !params.next.startsWith("//")
      ? params.next
      : "/account";

  const [salon, existing] = await Promise.all([
    getPublicSalon(),
    getCustomerSession(),
  ]);

  if (existing) {
    redirect(nextPath);
  }

  if (!salon) {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-[#0E0B09] px-5 text-warm-white">
        <div className="max-w-md rounded-[var(--radius-outer)] border border-warm-white/12 bg-[var(--color-obsidian-espresso)] p-8 text-center space-y-3">
          <h1 className="font-display text-2xl font-semibold tracking-[-0.03em]">
            Accounts unavailable.
          </h1>
          <p className="text-[13.5px] text-soft-oat/65">
            Customer accounts are not active right now.
          </p>
          <Link
            href="/"
            className="inline-block text-[13px] font-semibold text-[var(--color-signal-terracotta)] underline"
          >
            Return home
          </Link>
        </div>
      </div>
    );
  }

  return (
    <ModernLoginSignup
      salonSlug={salon.slug}
      salonName={salon.name}
      nextPath={nextPath}
      defaultMode={params.mode === "register" ? "register" : "login"}
    />
  );
}
