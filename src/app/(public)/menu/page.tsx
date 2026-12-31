import type { Metadata } from "next";
import Link from "next/link";
import { query } from "@/lib/db/pool";
import { getPublicSalon } from "@/lib/db/public-salon";
import { formatCurrency, formatDuration } from "@/lib/formatting/currency";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { filterAndGroupServices } from "../booking/service-picker.utils";

export const metadata: Metadata = {
  title: "Service Menu",
};

function toSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "other";
}

export default async function PublicMenuPage() {
  const salon = await getPublicSalon();
  if (!salon) {
    return (
      <Card className="p-8 text-center text-sm text-muted-coffee">
        Service menu unavailable.
      </Card>
    );
  }

  const { rows } = await query<{
    id: string;
    name: string;
    description: string | null;
    price: string;
    duration_minutes: number;
    category_name: string | null;
    category_description: string | null;
  }>(
    `SELECT s.id,
            s.name,
            s.description,
            s.price,
            s.duration_minutes,
            c.name AS category_name,
            c.description AS category_description
     FROM public.services s
     LEFT JOIN public.service_categories c ON c.id = s.category_id
     WHERE s.salon_id = $1 AND s.is_active = true
     ORDER BY c.sort_order ASC NULLS LAST, c.name ASC NULLS LAST, s.name ASC`,
    [salon.id],
  );

  const normalized = rows.map((svc) => ({
    id: svc.id,
    name: svc.name,
    description: svc.description,
    price: Number(svc.price),
    duration_minutes: svc.duration_minutes,
    category_name: svc.category_name,
  }));

  const categoryDescriptions = new Map<string, string>();
  for (const r of rows) {
    if (r.category_name && r.category_description && !categoryDescriptions.has(r.category_name)) {
      categoryDescriptions.set(r.category_name, r.category_description);
    }
  }

  const groups = filterAndGroupServices(normalized, "all", "");

  return (
    <div className="space-y-10">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="font-display text-[clamp(2.2rem,4.5vw,3.4rem)] font-semibold leading-[0.98] tracking-[-0.035em] text-[var(--color-obsidian-espresso)]">
            {salon.name} menu
            <span className="text-[var(--color-signal-terracotta)]">.</span>
          </h1>
          <p className="text-[13.5px] text-muted-coffee tabular-nums">
            {rows.length} service{rows.length === 1 ? "" : "s"} across {groups.length}{" "}
            {groups.length === 1 ? "category" : "categories"}
          </p>
        </div>
        <Button asChild>
          <Link href="/booking">Book Online</Link>
        </Button>
      </div>

      {/* Category Jump Bar */}
      {groups.length > 1 ? (
        <nav
          aria-label="Service categories"
          className="flex flex-wrap gap-2 border-y border-[var(--color-obsidian-espresso)]/10 py-3"
        >
          {groups.map((group) => (
            <a
              key={group.category}
              href={`#cat-${toSlug(group.category)}`}
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--color-obsidian-espresso)]/14 bg-warm-white px-3.5 py-1.5 text-[12.5px] font-medium text-[var(--color-obsidian-espresso)] hover:border-[var(--color-obsidian-espresso)] transition-colors"
            >
              <span>{group.category}</span>
              <span className="text-[11px] text-muted-coffee tabular-nums">
                ({group.services.length})
              </span>
            </a>
          ))}
        </nav>
      ) : null}

      {/* Category-wise Service Sections */}
      {groups.length === 0 ? (
        <Card className="p-8 text-center text-sm text-muted-coffee">
          No active services listed yet.
        </Card>
      ) : (
        <div className="space-y-12">
          {groups.map((group) => {
            const catDesc = categoryDescriptions.get(group.category);
            return (
              <section
                key={group.category}
                id={`cat-${toSlug(group.category)}`}
                className="scroll-mt-24 space-y-4"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[var(--color-obsidian-espresso)]/14 pb-3">
                  <div className="space-y-0.5">
                    <h2 className="font-display text-[clamp(1.5rem,2.6vw,2rem)] font-semibold tracking-[-0.025em] text-[var(--color-obsidian-espresso)]">
                      {group.category}
                    </h2>
                    {catDesc ? (
                      <p className="text-[13px] text-muted-coffee">{catDesc}</p>
                    ) : null}
                  </div>
                  <span className="text-[12px] font-medium text-muted-coffee tabular-nums">
                    {group.services.length}{" "}
                    {group.services.length === 1 ? "service" : "services"}
                  </span>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  {group.services.map((svc) => (
                    <article
                      key={svc.id}
                      className="flex flex-col justify-between gap-3 rounded-[var(--radius-outer)] border border-[var(--color-obsidian-espresso)]/10 bg-warm-white p-5 transition-[border-color] duration-150 hover:border-[var(--color-obsidian-espresso)]/25"
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div className="min-w-0 space-y-1">
                          <h3 className="font-display text-[17px] font-semibold leading-snug tracking-[-0.015em] text-[var(--color-obsidian-espresso)]">
                            {svc.name}
                          </h3>
                          {svc.description ? (
                            <p className="text-[12.5px] leading-relaxed text-muted-coffee">
                              {svc.description}
                            </p>
                          ) : null}
                        </div>
                        <span className="shrink-0 font-display text-[16px] font-semibold tabular-nums text-[var(--color-signal-terracotta)]">
                          {formatCurrency(svc.price, salon.currency_code)}
                        </span>
                      </div>

                      <div className="flex items-center justify-between border-t border-[var(--color-obsidian-espresso)]/8 pt-3 text-[12px] text-muted-coffee">
                        <span className="tabular-nums">
                          {formatDuration(svc.duration_minutes)}
                        </span>
                        <Link
                          href="/booking"
                          className="font-semibold text-[var(--color-obsidian-espresso)] hover:text-[var(--color-signal-terracotta)] transition-colors"
                        >
                          Book chair
                        </Link>
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
