import Link from "next/link";
import { getPublicSalon } from "@/lib/db/public-salon";
import { getCustomerSession } from "@/lib/auth/customer-session";
import { ScrollProgressRail } from "@/components/motion/MotionPrimitives";
import { PublicHeaderNav } from "./PublicHeaderNav";

export const dynamic = "force-dynamic";

export default async function PublicPortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [salon, customer] = await Promise.all([
    getPublicSalon(),
    getCustomerSession(),
  ]);
  const salonName = salon?.name ?? "Salon Studio";
  const customerFirstName = customer
    ? (customer.fullName.trim().split(/\s+/)[0] ?? null)
    : null;

  return (
    <div className="min-h-dvh bg-[var(--color-alabaster)] text-[var(--color-obsidian-espresso)] flex flex-col overflow-x-clip">
      <ScrollProgressRail />

      <header className="sticky top-0 z-30 border-b border-warm-white/10 bg-[var(--color-obsidian-espresso)]">
        <div className="flex h-[76px] w-full items-center justify-between gap-4 px-5 sm:px-8 lg:px-10">
          <Link
            href="/"
            aria-label={salonName}
            title={salonName}
            className="inline-flex items-center gap-3 hover:opacity-85 transition-opacity min-w-0"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/salon-mark-light.webp"
              alt={salonName}
              width={40}
              height={40}
              loading="eager"
              fetchPriority="high"
              className="h-10 w-10 shrink-0 object-contain"
            />
            <span className="hidden sm:inline font-display text-[15px] font-bold tracking-[-0.02em] text-warm-white truncate">
              {salonName}
            </span>
          </Link>

          <PublicHeaderNav
            isLoggedIn={Boolean(customer)}
            customerFirstName={customerFirstName}
          />
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-[1440px] px-5 py-12 sm:px-10 sm:py-16 lg:px-16 min-w-0">
        {children}
      </main>

      <footer className="border-t border-[var(--color-obsidian-espresso)]/12 bg-[var(--color-alabaster)] py-10">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-start justify-between gap-6 px-5 sm:px-10 lg:px-16 text-[13.5px] text-muted-coffee">
          <div className="space-y-1">
            <p className="font-display text-lg font-extrabold uppercase tracking-[-0.025em] text-[var(--color-obsidian-espresso)]">
              {salonName}
            </p>
            {salon?.address ? <p>{salon.address}</p> : null}
            {salon?.phone ? (
              <p className="tabular-nums">
                <a
                  href={`tel:${salon.phone}`}
                  className="hover:text-[var(--color-signal-terracotta)] transition-colors"
                >
                  {salon.phone}
                </a>
              </p>
            ) : null}
          </div>
          <div className="flex flex-wrap items-center gap-6">
            <Link
              href="/"
              className="hover:text-[var(--color-obsidian-espresso)] transition-colors"
            >
              Home
            </Link>
            <Link
              href="/menu"
              className="hover:text-[var(--color-obsidian-espresso)] transition-colors"
            >
              Menu
            </Link>
            <Link
              href="/stylists"
              className="hover:text-[var(--color-obsidian-espresso)] transition-colors"
            >
              Stylists
            </Link>
            <Link
              href="/login"
              className="font-semibold text-[var(--color-obsidian-espresso)] underline hover:text-[var(--color-signal-terracotta)] transition-colors"
            >
              Staff sign in
            </Link>
            <span className="text-muted-coffee/75">
              Powered by AVENIQ SalonOS
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
