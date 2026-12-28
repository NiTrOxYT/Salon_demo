import Link from "next/link";
import { ArrowUpRight, MapPin, Phone, Mail, Clock, Sparkles } from "lucide-react";
import { query } from "@/lib/db/pool";
import { getPublicSalon } from "@/lib/db/public-salon";
import { formatCurrency, formatDuration } from "@/lib/formatting/currency";
import { ParallaxComponent } from "@/components/ui/parallax-scrolling";
import { SalonEditorialMotion } from "@/components/salon-site/SalonEditorialMotion";
import { SalonHeader } from "@/components/salon-site/SalonHeader";
import { ScrollProgressRail } from "@/components/motion/MotionPrimitives";

export const dynamic = "force-dynamic";

interface PublicServiceRow {
  id: string;
  name: string;
  description: string | null;
  price: string;
  duration_minutes: number;
  category_name: string | null;
}

interface PublicStylistRow {
  id: string;
  full_name: string;
  title: string | null;
  bio: string | null;
}

const CARD_IMAGES = [
  "/images/card-haircut.webp",
  "/images/card-grooming.webp",
  "/images/card-skincare.webp",
  "/images/card-styling.webp",
];

const FEATURE_SHOWCASE_CARDS = [
  {
    title: "Haircuts & Styling",
    subtitle: "Precision cuts, finishes, and texture care.",
    image: "/images/card-haircut.webp",
  },
  {
    title: "Grooming & Shave",
    subtitle: "Hot towel rituals and crisp beard shaping.",
    image: "/images/card-grooming.webp",
  },
  {
    title: "Skin & Facial Care",
    subtitle: "Botanical oils and targeted facial treatments.",
    image: "/images/card-skincare.webp",
  },
  {
    title: "Blowdry & Finish",
    subtitle: "Gloss, smoothing, and event-ready styling.",
    image: "/images/card-styling.webp",
  },
];

function toSlug(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export default async function SalonHomePage() {
  const salon = await getPublicSalon();

  const salonName = salon?.name ?? "Atelier Aura Salon & Spa";
  const branchName = salon?.branch_name ?? "Flagship studio";
  const currencyCode = salon?.currency_code ?? "INR";
  const cityLabel =
    salon?.address?.split(",")[1]?.trim() ||
    salon?.address?.split(",")[0]?.trim() ||
    "Bengaluru";

  let services: PublicServiceRow[] = [];
  let stylists: PublicStylistRow[] = [];

  if (salon) {
    const [svcRes, empRes] = await Promise.all([
      query<PublicServiceRow>(
        `SELECT s.id, s.name, s.description, s.price, s.duration_minutes,
                c.name AS category_name
         FROM public.services s
         LEFT JOIN public.service_categories c ON c.id = s.category_id
         WHERE s.salon_id = $1 AND s.is_active = true
         ORDER BY c.sort_order ASC NULLS LAST, s.name ASC`,
        [salon.id],
      ),
      query<PublicStylistRow>(
        `SELECT id, full_name, title, bio
         FROM public.employees
         WHERE salon_id = $1 AND is_active = true AND is_bookable = true
         ORDER BY full_name ASC`,
        [salon.id],
      ),
    ]);
    services = svcRes.rows;
    stylists = empRes.rows;
  }

  // Group live services by category for visual cards + full rate ledger
  const groupedServices = new Map<string, PublicServiceRow[]>();
  for (const svc of services) {
    const cat = svc.category_name ?? "Signature services";
    const list = groupedServices.get(cat) ?? [];
    list.push(svc);
    groupedServices.set(cat, list);
  }
  const categories = Array.from(groupedServices.entries());

  // Build 4-up moody service visual cards from live categories (or curated fallback showcase)
  const visualCards =
    categories.length >= 2
      ? categories.slice(0, 4).map(([catName, items], idx) => {
          const minPrice = Math.min(...items.map((s) => Number(s.price)));
          return {
            title: catName,
            subtitle: `From ${formatCurrency(minPrice, currencyCode)}, ${items.length} ${items.length === 1 ? "service" : "services"}`,
            href: `#cat-${toSlug(catName)}`,
            image: CARD_IMAGES[idx % CARD_IMAGES.length],
          };
        })
      : FEATURE_SHOWCASE_CARDS.map((card) => ({
          title: card.title,
          subtitle: card.subtitle,
          href: "#menu",
          image: card.image,
        }));

  return (
    <div className="min-h-dvh bg-[var(--color-alabaster)] text-[var(--color-obsidian-espresso)]">
      <ScrollProgressRail />
      {/* Scroll-aware Header — transparent over hero, obsidian once scrolled */}
      <SalonHeader salonName={salonName} />

      <main id="top">
        {/* 1. Seamless editorial portrait parallax hero (tone composition + @osmosupply depth) */}
        <ParallaxComponent
          title={
            salonName.trim().split(/\s+/).length > 1
              ? salonName.trim().split(/\s+/).slice(0, -1).join(" ")
              : salonName
          }
          accentTitle={
            salonName.trim().split(/\s+/).length > 1
              ? salonName.trim().split(/\s+/).slice(-1)[0]
              : undefined
          }
          headlineLines={["Hair, skin, and", "grooming studio"]}
          headlineAccent={`in ${cityLabel}.`}
          tagline="Cuts, colour, facials, and classic grooming for the whole family. Open Tue–Sun, 10 AM – 7:30 PM."
          portraitSrc="/images/parallax-portrait.webp"
        >
          <div className="mx-auto flex max-w-[1440px] flex-col items-center justify-center gap-6 px-5 py-20 text-center sm:px-10 sm:py-28 lg:px-16">
            <Sparkles
              aria-hidden="true"
              className="h-10 w-10 text-[var(--color-signal-terracotta)]"
              strokeWidth={1.5}
            />
            <p className="max-w-[44ch] text-[17px] sm:text-[19px] leading-[1.55] text-soft-oat/85">
              Hair, skin, and grooming studio in {cityLabel}. Open Tuesday to
              Sunday, booked directly online.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
              <Link
                href="/booking"
                className="inline-flex h-12 items-center gap-2 rounded-[var(--radius-control)] bg-[var(--color-signal-terracotta)] px-6 text-[14px] font-bold text-warm-white hover:bg-[var(--color-signal-terracotta-hover)] transition-colors"
              >
                <span>Reserve a chair</span>
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <a
                href="#menu"
                className="inline-flex h-12 items-center rounded-[var(--radius-control)] border border-warm-white/25 px-6 text-[14px] font-medium text-warm-white hover:border-warm-white/60 transition-colors"
              >
                Explore menu
              </a>
            </div>
          </div>
        </ParallaxComponent>

        <SalonEditorialMotion>
          {/* 2. Signature Visual Service Cards (inspired by HAUS 4-up dark photo strip) */}
          <section
            id="services"
            className="mx-auto max-w-[1440px] px-5 py-20 sm:px-10 sm:py-28 lg:px-16 scroll-mt-16"
          >
            <div
              data-editorial-reveal
              className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between mb-12"
            >
              <h2 className="font-display font-semibold text-[clamp(2.2rem,4.4vw,3.75rem)] leading-[1.02] tracking-[-0.03em] text-[var(--color-obsidian-espresso)] max-w-[16ch]">
                Craft that defines{" "}
                <span className="text-[var(--color-signal-terracotta)]">
                  you.
                </span>
              </h2>
              <div className="flex flex-col items-start md:items-end gap-4 max-w-[36ch] md:text-right">
                <p className="text-[14.5px] leading-[1.6] text-muted-coffee">
                  Hair, skin, and grooming services tailored to your schedule
                  and booked live in seconds.
                </p>
                <a
                  href="#menu"
                  className="inline-flex h-10 items-center gap-2 rounded-full bg-[var(--color-signal-terracotta)] px-5 text-[13px] font-semibold text-warm-white hover:bg-[var(--color-signal-terracotta-hover)] transition-colors"
                >
                  <span>Explore menu</span>
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </div>
            </div>

            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {visualCards.map((card) => (
                <a
                  key={card.title}
                  href={card.href}
                  data-editorial-reveal
                  className="group relative overflow-hidden rounded-[var(--radius-card)] bg-[var(--color-obsidian-espresso)] aspect-[4/3] sm:aspect-[4/4.3] block"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={card.image}
                    alt={card.title}
                    className="h-full w-full object-cover object-center transition-transform duration-500 ease-out group-hover:scale-[1.06]"
                    loading="lazy"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-[#120F0D]/92 via-[#120F0D]/32 to-transparent"
                  />
                  <div className="absolute inset-x-0 bottom-0 p-5 space-y-1.5">
                    <span className="inline-flex h-7 w-7 items-center justify-center rounded-[var(--radius-chip)] bg-[var(--color-signal-terracotta)] text-warm-white">
                      <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <h3 className="font-display text-[20px] font-extrabold leading-tight tracking-[-0.02em] text-warm-white">
                      {card.title}
                    </h3>
                    <p className="text-[12.5px] text-soft-oat/85 tabular-nums">
                      {card.subtitle}
                    </p>
                  </div>
                </a>
              ))}
            </div>
          </section>

          {/* 3. Our Space — Asymmetric Split (Image Left, Crisp Studio Info Right) */}
          <section
            id="space"
            className="border-t border-[var(--color-obsidian-espresso)]/10 bg-warm-white/60 scroll-mt-16"
          >
            <div className="mx-auto max-w-[1440px] px-5 py-20 sm:px-10 sm:py-28 lg:px-16">
              <div className="grid gap-10 lg:grid-cols-12 lg:items-center lg:gap-14">
                <div data-editorial-reveal className="lg:col-span-6 min-w-0">
                  <div className="concentric-frame">
                    <div className="concentric-inner overflow-hidden border border-border bg-[var(--color-obsidian-espresso)] aspect-[3/2]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        data-parallax-img
                        src="/images/ritual-lounge.webp"
                        alt={`${salonName} interior lounge`}
                        className="h-full w-full object-cover scale-[1.1]"
                        loading="lazy"
                      />
                    </div>
                  </div>
                </div>

                <div
                  data-editorial-reveal
                  className="lg:col-span-6 space-y-6 max-w-[54ch]"
                >
                  <h2 className="font-display font-semibold text-[clamp(2.1rem,4.2vw,3.5rem)] leading-[1.02] tracking-[-0.03em] text-[var(--color-obsidian-espresso)]">
                    A modern space built for{" "}
                    <span className="text-[var(--color-signal-terracotta)]">
                      care.
                    </span>
                  </h2>
                  <p className="text-[15.5px] leading-[1.65] text-muted-coffee">
                    Quiet daylight, private skin and scalp suites, and zero
                    double-booked chairs at {branchName} in {cityLabel}.
                  </p>

                  <dl className="grid gap-3 pt-2 text-[14px] text-[var(--color-obsidian-espresso)] sm:grid-cols-2">
                    <div className="flex items-start gap-2.5">
                      <MapPin
                        className="h-4 w-4 shrink-0 mt-0.5 text-[var(--color-signal-terracotta)]"
                        aria-hidden="true"
                      />
                      <span>{salon?.address ?? `${branchName}, ${cityLabel}`}</span>
                    </div>
                    <div className="flex items-start gap-2.5">
                      <Clock
                        className="h-4 w-4 shrink-0 mt-0.5 text-[var(--color-signal-terracotta)]"
                        aria-hidden="true"
                      />
                      <span className="tabular-nums">Tue–Sun, 10:00 – 19:30</span>
                    </div>
                  </dl>

                  <div className="pt-2 flex flex-wrap items-center gap-4">
                    <Link
                      href="/booking"
                      className="inline-flex h-11 items-center gap-2 rounded-[var(--radius-control)] bg-[var(--color-obsidian-espresso)] px-6 text-[13.5px] font-semibold text-warm-white hover:bg-[var(--color-signal-terracotta)] transition-colors"
                    >
                      <span>Reserve a chair</span>
                      <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                    {salon?.phone ? (
                      <a
                        href={`tel:${salon.phone}`}
                        className="inline-flex items-center gap-2 text-[14px] font-medium text-[var(--color-obsidian-espresso)] hover:text-[var(--color-signal-terracotta)] tabular-nums transition-colors"
                      >
                        <Phone className="h-4 w-4" aria-hidden="true" />
                        <span>{salon.phone}</span>
                      </a>
                    ) : null}
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* 4. Full-Bleed Kinetic EXPERIENCE Band (HAUS signature contrast strip) */}
          <section className="relative overflow-hidden bg-[var(--color-obsidian-espresso)] py-10 sm:py-14">
            <div
              data-marquee-track
              className="whitespace-nowrap will-change-transform flex items-baseline gap-8 px-6 sm:px-12"
            >
              <span className="font-display font-semibold uppercase text-[clamp(3.2rem,8.4vw,7.6rem)] leading-none tracking-[-0.035em] text-warm-white">
                Experience
              </span>
              <span className="font-display font-semibold uppercase text-[clamp(3.2rem,8.4vw,7.6rem)] leading-none tracking-[-0.035em] text-[var(--color-signal-terracotta)]">
                {salonName}
              </span>
            </div>
          </section>

          {/* 5. Live Service Menu Ledger (PostgreSQL-backed) */}
          <section
            id="menu"
            className="mx-auto max-w-[1440px] px-5 py-20 sm:px-10 sm:py-28 lg:px-16 scroll-mt-16"
          >
            <div className="grid gap-12 lg:grid-cols-12">
              <div className="lg:col-span-4 lg:sticky lg:top-24 lg:self-start space-y-5">
                <h2 className="font-display font-semibold text-[clamp(2.3rem,4.2vw,3.4rem)] leading-[1.02] tracking-[-0.03em] text-[var(--color-obsidian-espresso)]">
                  Full{" "}
                  <span className="text-[var(--color-signal-terracotta)]">
                    menu.
                  </span>
                </h2>
                <p className="max-w-[30ch] text-[14.5px] leading-[1.6] text-muted-coffee">
                  Live rates and chair durations straight from the salon system.
                  Tap any service to book an open slot.
                </p>
                {categories.length > 1 ? (
                  <nav
                    aria-label="Menu categories"
                    className="flex flex-wrap gap-x-4 gap-y-2 lg:flex-col lg:items-start pt-1"
                  >
                    {categories.map(([cat]) => (
                      <a
                        key={cat}
                        href={`#cat-${toSlug(cat)}`}
                        className="text-[13.5px] font-medium text-muted-coffee hover:text-[var(--color-signal-terracotta)] transition-colors"
                      >
                        {cat}
                      </a>
                    ))}
                  </nav>
                ) : null}
              </div>

              <div className="lg:col-span-8 min-w-0">
                {categories.length === 0 ? (
                  <p className="border-t border-border py-10 text-[15px] text-muted-coffee">
                    Menu items are being updated. Visit{" "}
                    <Link
                      href="/booking"
                      className="underline text-[var(--color-signal-terracotta)]"
                    >
                      online booking
                    </Link>{" "}
                    for open slots.
                  </p>
                ) : (
                  <div className="space-y-12">
                    {categories.map(([categoryName, items]) => (
                      <div
                        key={categoryName}
                        id={`cat-${toSlug(categoryName)}`}
                        data-editorial-reveal
                        className="scroll-mt-24"
                      >
                        <h3 className="font-display text-[22px] sm:text-[26px] font-extrabold uppercase tracking-[-0.025em] text-[var(--color-obsidian-espresso)] pb-3 border-b-2 border-[var(--color-obsidian-espresso)]">
                          {categoryName}
                        </h3>
                        <ul className="divide-y divide-border">
                          {items.map((svc) => (
                            <li key={svc.id}>
                              <Link
                                href="/booking"
                                className="group flex items-baseline justify-between gap-6 py-4 -mx-3 px-3 rounded-[var(--radius-inner)] hover:bg-soft-oat/60 transition-colors"
                              >
                                <div className="min-w-0 space-y-0.5">
                                  <p className="text-[16px] font-semibold text-[var(--color-obsidian-espresso)] group-hover:text-[var(--color-signal-terracotta)] transition-colors">
                                    {svc.name}
                                  </p>
                                  {svc.description ? (
                                    <p className="text-[13px] text-muted-coffee max-w-[52ch]">
                                      {svc.description}
                                    </p>
                                  ) : null}
                                </div>
                                <div className="flex items-baseline gap-4 shrink-0 tabular-nums">
                                  <span className="hidden sm:inline text-[12.5px] text-muted-coffee">
                                    {formatDuration(svc.duration_minutes)}
                                  </span>
                                  <span className="font-display text-[19px] sm:text-[21px] font-extrabold text-[var(--color-obsidian-espresso)]">
                                    {formatCurrency(
                                      Number(svc.price),
                                      currencyCode,
                                    )}
                                  </span>
                                </div>
                              </Link>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* 6. Dark Cinematic Stylists Showcase (HAUS dark band energy) */}
          {stylists.length > 0 ? (
            <section
              id="stylists"
              className="relative overflow-hidden bg-[var(--color-obsidian-espresso)] text-warm-white scroll-mt-16"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-[var(--color-signal-terracotta)]/20 blur-3xl"
              />
              <div className="relative mx-auto max-w-[1440px] px-5 py-20 sm:px-10 sm:py-28 lg:px-16">
                <div
                  data-editorial-reveal
                  className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between mb-12"
                >
                  <h2 className="font-display font-semibold text-[clamp(2.2rem,4.4vw,3.6rem)] leading-[1.02] tracking-[-0.03em] text-warm-white">
                    Our{" "}
                    <span className="text-[var(--color-signal-terracotta)]">
                      stylists.
                    </span>
                  </h2>
                  <p className="text-[14.5px] text-soft-oat/75 max-w-[36ch] sm:text-right">
                    Request your preferred specialist or let the calendar pair
                    you with the next open chair.
                  </p>
                </div>

                <ol className="divide-y divide-warm-white/15 border-y border-warm-white/15">
                  {stylists.map((emp, idx) => (
                    <li
                      key={emp.id}
                      data-editorial-reveal
                      className="grid gap-4 py-7 md:grid-cols-12 md:items-center md:gap-8"
                    >
                      <span className="md:col-span-1 font-display text-lg font-bold text-[var(--color-signal-terracotta)] tabular-nums">
                        {String(idx + 1).padStart(2, "0")}
                      </span>
                      <div className="md:col-span-4 space-y-1">
                        <h3 className="font-display text-[clamp(1.7rem,2.8vw,2.4rem)] font-extrabold leading-none tracking-[-0.025em] text-warm-white">
                          {emp.full_name}
                        </h3>
                        <p className="text-[13px] font-medium text-[var(--color-signal-terracotta)]">
                          {emp.title ?? "Stylist"}
                        </p>
                      </div>
                      <p className="md:col-span-5 text-[14px] leading-[1.6] text-soft-oat/75 max-w-[48ch]">
                        {emp.bio ??
                          "Available for consultations, cuts, styling, and tailored treatments."}
                      </p>
                      <div className="md:col-span-2 md:text-right">
                        <Link
                          href="/booking"
                          className="inline-flex h-10 items-center gap-1.5 rounded-[var(--radius-control)] border border-warm-white/25 px-4 text-[13px] font-semibold text-warm-white hover:border-[var(--color-signal-terracotta)] hover:bg-[var(--color-signal-terracotta)] transition-colors"
                        >
                          <span>Book</span>
                          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                      </div>
                    </li>
                  ))}
                </ol>
              </div>
            </section>
          ) : null}

          {/* 7. Closing Action Frame ("Ready for a fresh look?") */}
          <section className="mx-auto max-w-[1440px] px-5 py-20 sm:px-10 sm:py-24 lg:px-16">
            <div
              data-editorial-reveal
              className="rounded-[var(--radius-outer)] p-2 bg-[var(--color-obsidian-espresso)]"
            >
              <div className="rounded-[calc(var(--radius-outer)-0.5rem)] relative overflow-hidden grid lg:grid-cols-12 items-center">
                <div className="lg:col-span-5 h-56 lg:h-full bg-black">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/images/ritual-hair.webp"
                    alt="Salon tools and botanical serum"
                    className="h-full w-full object-cover opacity-85"
                    loading="lazy"
                  />
                </div>
                <div className="lg:col-span-7 p-8 sm:p-12 lg:p-16 space-y-6 bg-[var(--color-obsidian-espresso)]">
                  <h2 className="font-display font-semibold text-[clamp(2.1rem,4.2vw,3.6rem)] leading-[1.02] tracking-[-0.03em] text-warm-white">
                    Ready for a fresh{" "}
                    <span className="text-[var(--color-signal-terracotta)]">
                      look?
                    </span>
                  </h2>
                  <p className="text-[15px] text-soft-oat/80 max-w-[40ch]">
                    Pick your service, stylist, and exact time slot online —
                    confirmed instantly with zero phone tag.
                  </p>
                  <div className="flex flex-wrap items-center gap-4">
                    <Link
                      href="/booking"
                      className="inline-flex h-12 items-center gap-2 rounded-[var(--radius-control)] bg-[var(--color-signal-terracotta)] px-6 text-[14px] font-bold text-warm-white hover:bg-[var(--color-signal-terracotta-hover)] transition-colors"
                    >
                      <span>Book an appointment</span>
                      <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                    <Link
                      href="/menu"
                      className="text-[14px] font-medium text-warm-white/90 underline hover:text-[var(--color-signal-terracotta)] transition-colors"
                    >
                      View full menu
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </section>
        </SalonEditorialMotion>
      </main>

      {/* Clean Architectural Footer */}
      <footer
        id="visit"
        className="border-t border-[var(--color-obsidian-espresso)]/12 bg-[var(--color-alabaster)] py-12 scroll-mt-16"
      >
        <div className="mx-auto max-w-[1440px] px-5 sm:px-10 lg:px-16">
          <div className="flex flex-col gap-8 md:flex-row md:items-start md:justify-between">
            <div className="space-y-3 max-w-sm">
              <p className="font-display text-2xl font-black uppercase tracking-[-0.03em] text-[var(--color-obsidian-espresso)]">
                {salonName}
              </p>
              <div className="space-y-1.5 text-[13.5px] text-muted-coffee">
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
                {salon?.email ? (
                  <p className="flex items-center gap-1.5">
                    <Mail className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <a
                      href={`mailto:${salon.email}`}
                      className="break-all hover:text-[var(--color-signal-terracotta)] transition-colors"
                    >
                      {salon.email}
                    </a>
                  </p>
                ) : null}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-x-7 gap-y-3 text-[13.5px] font-medium text-muted-coffee">
              <Link
                href="/booking"
                className="hover:text-[var(--color-obsidian-espresso)] transition-colors"
              >
                Online booking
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
        </div>
      </footer>
    </div>
  );
}
