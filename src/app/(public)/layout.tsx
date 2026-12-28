import Link from "next/link";
import { getPublicSalon } from "@/lib/db/public-salon";
import { Button } from "@/components/ui/button";
import { ScrollProgressRail } from "@/components/motion/MotionPrimitives";

export const dynamic = "force-dynamic";

export default async function PublicPortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const salon = await getPublicSalon();

  return (
    <div className="min-h-dvh bg-ivory text-deep-espresso flex flex-col overflow-x-clip">
      <ScrollProgressRail />

      <header className="sticky top-0 z-20 border-b border-border/80 bg-ivory/92 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-4 px-5 sm:px-8">
          <Link href="/booking" className="leading-none min-w-0">
            <p className="font-serif text-[22px] font-medium tracking-[-0.015em] text-deep-espresso truncate">
              {salon?.name ?? "Salon Studio"}
            </p>
            {salon?.branch_name ? (
              <p className="text-[11px] text-muted-coffee mt-0.5 truncate">
                {salon.branch_name}
              </p>
            ) : null}
          </Link>

          <nav
            aria-label="Salon navigation"
            className="flex items-center gap-3 sm:gap-5 text-sm font-medium shrink-0"
          >
            <Link
              href="/menu"
              className="hidden sm:inline text-muted-coffee hover:text-deep-espresso transition-colors"
            >
              Services
            </Link>
            <Link
              href="/stylists"
              className="hidden sm:inline text-muted-coffee hover:text-deep-espresso transition-colors"
            >
              Stylists
            </Link>
            <Button asChild size="sm">
              <Link href="/booking">Book now</Link>
            </Button>
          </nav>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-5xl px-5 py-10 sm:px-8 sm:py-12 min-w-0">
        {children}
      </main>

      <footer className="border-t border-border/80 bg-soft-oat/35 py-6">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-5 text-xs text-muted-coffee sm:px-8">
          <div>
            <p className="font-medium text-deep-espresso">
              {salon?.name ?? "Salon Studio"}
            </p>
            {salon?.address ? <p>{salon.address}</p> : null}
            {salon?.phone ? <p className="tabular-nums">{salon.phone}</p> : null}
          </div>
          <div className="flex items-center gap-5">
            <Link href="/login" className="hover:text-deep-espresso underline">
              Staff sign in
            </Link>
            <span>Powered by AVENIQ SalonOS</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
