import Link from "next/link";
import { getPublicSalon } from "@/lib/db/public-salon";
import { getCustomerSession } from "@/lib/auth/customer-session";
import { ScrollProgressRail } from "@/components/motion/MotionPrimitives";
import { PublicHeaderNav } from "./PublicHeaderNav";
import { SalonFooter } from "@/components/salon-site/SalonFooter";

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

      <SalonFooter
        salonName={salonName}
        branchName={salon?.branch_name}
        address={salon?.address}
        phone={salon?.phone}
        email={salon?.email}
        year={new Date().getFullYear()}
      />
    </div>
  );
}
