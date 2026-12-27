import Link from "next/link";
import { getPublicSalon } from "@/lib/db/public-salon";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function PublicPortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const salon = await getPublicSalon();

  return (
    <div className="min-h-dvh bg-ivory text-deep-espresso flex flex-col">
      <header className="sticky top-0 z-20 border-b border-border/80 bg-warm-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-4 px-5 sm:px-8">
          <Link href="/booking" className="leading-none">
            <p className="font-serif text-xl font-semibold text-deep-espresso">
              {salon?.name ?? "Salon Studio"}
            </p>
            {salon?.branch_name ? (
              <p className="text-[10px] uppercase tracking-[0.14em] text-muted-coffee mt-0.5">
                {salon.branch_name}
              </p>
            ) : null}
          </Link>

          <nav aria-label="Salon navigation" className="flex items-center gap-4 text-xs font-medium">
            <Link href="/menu" className="text-muted-coffee hover:text-deep-espresso">
              Services
            </Link>
            <Link href="/stylists" className="text-muted-coffee hover:text-deep-espresso">
              Stylists
            </Link>
            <Button asChild size="sm">
              <Link href="/booking">Book Now</Link>
            </Button>
          </nav>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-5xl px-5 py-10 sm:px-8">
        {children}
      </main>

      <footer className="border-t border-border/80 bg-soft-oat/40 py-6">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-5 text-xs text-muted-coffee sm:px-8">
          <div>
            <p className="font-medium text-deep-espresso">{salon?.name ?? "Salon Studio"}</p>
            {salon?.address ? <p>{salon.address}</p> : null}
            {salon?.phone ? <p>{salon.phone}</p> : null}
          </div>
          <div className="flex items-center gap-4">
            <Link href="/login" className="hover:text-deep-espresso underline">
              Staff Login
            </Link>
            <span className="text-[11px] opacity-80">Powered by AVENIQ SalonOS</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
