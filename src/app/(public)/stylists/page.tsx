import type { Metadata } from "next";
import Link from "next/link";
import { query } from "@/lib/db/pool";
import { getPublicSalon } from "@/lib/db/public-salon";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Our Stylists",
};

export default async function PublicStylistsPage() {
  const salon = await getPublicSalon();
  if (!salon) {
    return <Card className="p-8 text-center text-sm text-muted-coffee">Stylists unavailable.</Card>;
  }

  const { rows } = await query<{
    id: string;
    full_name: string;
    title: string | null;
    bio: string | null;
  }>(
    `SELECT id, full_name, title, bio FROM public.employees
     WHERE salon_id = $1 AND is_active = true AND is_bookable = true
     ORDER BY full_name ASC`,
    [salon.id],
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-caramel">
            Our Team
          </p>
          <h1 className="font-serif text-4xl font-semibold">Meet the Stylists</h1>
        </div>
        <Button asChild>
          <Link href="/booking">Book a Stylist</Link>
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {rows.map((emp) => (
          <Card key={emp.id} className="p-6 space-y-2">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-soft-oat font-serif text-xl font-semibold text-caramel">
              {emp.full_name.charAt(0).toUpperCase()}
            </div>
            <h2 className="font-serif text-2xl font-semibold text-deep-espresso">
              {emp.full_name}
            </h2>
            <p className="text-xs font-medium uppercase tracking-wider text-caramel">
              {emp.title ?? "Stylist"}
            </p>
            {emp.bio ? <p className="text-xs text-muted-coffee leading-relaxed">{emp.bio}</p> : null}
          </Card>
        ))}
      </div>
    </div>
  );
}
