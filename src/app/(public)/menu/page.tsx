import type { Metadata } from "next";
import Link from "next/link";
import { query } from "@/lib/db/pool";
import { getPublicSalon } from "@/lib/db/public-salon";
import { formatCurrency, formatDuration } from "@/lib/formatting/currency";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Service Menu",
};

export default async function PublicMenuPage() {
  const salon = await getPublicSalon();
  if (!salon) {
    return <Card className="p-8 text-center text-sm text-muted-coffee">Service menu unavailable.</Card>;
  }

  const { rows } = await query<{
    id: string;
    name: string;
    description: string | null;
    price: string;
    duration_minutes: number;
    category_name: string | null;
  }>(
    `SELECT s.id, s.name, s.description, s.price, s.duration_minutes, c.name AS category_name
     FROM public.services s
     LEFT JOIN public.service_categories c ON c.id = s.category_id
     WHERE s.salon_id = $1 AND s.is_active = true
     ORDER BY c.sort_order ASC NULLS LAST, s.name ASC`,
    [salon.id],
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-caramel">
            Menu &amp; Pricing
          </p>
          <h1 className="font-serif text-4xl font-semibold">{salon.name}</h1>
        </div>
        <Button asChild>
          <Link href="/booking">Book Online</Link>
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {rows.map((svc) => (
          <Card key={svc.id} className="p-5 space-y-2">
            <div className="flex items-start justify-between gap-3">
              <div>
                <Badge variant="caramel">{svc.category_name ?? "Service"}</Badge>
                <h2 className="mt-2 font-serif text-2xl font-semibold text-deep-espresso">
                  {svc.name}
                </h2>
              </div>
              <span className="font-semibold text-base tabular-nums text-caramel shrink-0">
                {formatCurrency(Number(svc.price), salon.currency_code)}
              </span>
            </div>
            {svc.description ? <p className="text-xs text-muted-coffee">{svc.description}</p> : null}
            <p className="text-[11px] text-muted-coffee">
              Duration: {formatDuration(svc.duration_minutes)}
            </p>
          </Card>
        ))}
      </div>
    </div>
  );
}
