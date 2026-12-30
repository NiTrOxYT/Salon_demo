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
    avatar_url: string | null;
  }>(
    `SELECT id, full_name, title, bio,
            CASE
              WHEN avatar_url LIKE 'data:%'
                THEN '/api/employees/' || id || '/avatar?v=' || left(md5(avatar_url), 10)
              ELSE avatar_url
            END AS avatar_url
     FROM public.employees
     WHERE salon_id = $1 AND is_active = true AND is_bookable = true
     ORDER BY full_name ASC`,
    [salon.id],
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-4xl font-medium tracking-[-0.02em] text-deep-espresso">
            Meet the stylists
          </h1>
        </div>
        <Button asChild>
          <Link href="/booking">Book a Stylist</Link>
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {rows.map((emp) => (
          <Card key={emp.id} className="p-6 space-y-3">
            {emp.avatar_url ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={emp.avatar_url}
                alt={emp.full_name}
                width={64}
                height={64}
                loading="lazy"
                className="h-16 w-16 rounded-full object-cover object-top border border-border bg-soft-oat"
              />
            ) : (
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-soft-oat font-serif text-xl font-semibold text-caramel border border-border">
                {emp.full_name.charAt(0).toUpperCase()}
              </div>
            )}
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
