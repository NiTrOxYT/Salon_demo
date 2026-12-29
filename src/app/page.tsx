import Link from "next/link";
import { ArrowUpRight, MapPin, Phone, Mail, Clock, Scissors } from "lucide-react";
import { query } from "@/lib/db/pool";
import { getPublicSalon } from "@/lib/db/public-salon";
import { formatCurrency, formatDuration } from "@/lib/formatting/currency";
import { ParallaxComponent } from "@/components/ui/parallax-scrolling";
import { SalonEditorialMotion } from "@/components/salon-site/SalonEditorialMotion";
import { SalonHeader } from "@/components/salon-site/SalonHeader";
import {
  ServicesShowcase,
  type ShowcaseCard,
} from "@/components/salon-site/ServicesShowcase";
import {
  MenuAccordion,
  type MenuCategoryGroup,
} from "@/components/salon-site/MenuAccordion";
import { ChairPassCard } from "@/components/salon-site/ChairPassCard";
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
  avatar_url: string | null;
}

const HAIR_VIDEO = "/videos/hair-showcase-v1.mp4";
const HAIR_POSTER = "/images/hair-poster-v1.webp";
const FACIAL_VIDEO = "/videos/facial-showcase-v1.mp4";
const FACIAL_POSTER = "/images/facial-poster-v1.webp";
const GROOMING_VIDEO = "/videos/grooming-showcase-v1.mp4";
const GROOMING_POSTER = "/images/grooming-poster-v1.webp";
const SPA_VIDEO = "/videos/spa-showcase-v1.mp4";
const SPA_POSTER = "/images/spa-poster-v1.webp";

const CARD_IMAGES = [
  HAIR_POSTER,
  FACIAL_POSTER,
  GROOMING_POSTER,
  SPA_POSTER,
  "/images/card-styling.webp",
];

function isHairCategory(categoryName: string): boolean {
  return /hair|cut|color|colour|style|styling|blowdry|keratin/i.test(
    categoryName,
  );
}

function isFacialCategory(categoryName: string): boolean {
  return /facial|skin|glow|peel|clean/i.test(categoryName);
}

function isGroomingCategory(categoryName: string): boolean {
  return /groom|shave|beard|men|trim/i.test(categoryName);
}

function isSpaCategory(categoryName: string): boolean {
  return /spa|massage|ritual|scalp|head|relax/i.test(categoryName);
}

function pickCategoryImage(categoryName: string, index: number): string {
  if (isHairCategory(categoryName)) {
    return HAIR_POSTER;
  }
  if (isFacialCategory(categoryName)) {
    return FACIAL_POSTER;
  }
  if (isGroomingCategory(categoryName)) {
    return GROOMING_POSTER;
  }
  if (isSpaCategory(categoryName)) {
    return SPA_POSTER;
  }
  return CARD_IMAGES[index % CARD_IMAGES.length] ?? "/images/card-styling.webp";
}

function pickCategoryVideo(categoryName: string): string | undefined {
  if (isHairCategory(categoryName)) return HAIR_VIDEO;
  if (isFacialCategory(categoryName)) return FACIAL_VIDEO;
  if (isGroomingCategory(categoryName)) return GROOMING_VIDEO;
  if (isSpaCategory(categoryName)) return SPA_VIDEO;
  return undefined;
}

const FEATURE_SHOWCASE_CARDS = [
  {
    title: "Haircuts & Styling",
    subtitle: "Precision cuts, finishes, and texture care.",
    image: HAIR_POSTER,
    video: HAIR_VIDEO,
  },
  {
    title: "Skin & Facial Care",
    subtitle: "Botanical oils and targeted facial treatments.",
    image: FACIAL_POSTER,
    video: FACIAL_VIDEO,
  },
  {
    title: "Grooming & Shave",
    subtitle: "Hot towel rituals and crisp beard shaping.",
    image: GROOMING_POSTER,
    video: GROOMING_VIDEO,
  },
  {
    title: "Spa & Scalp Rituals",
    subtitle: "Quiet reset suites with botanical infusions.",
    image: SPA_POSTER,
    video: SPA_VIDEO,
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
        `SELECT id, full_name, title, bio, avatar_url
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

  // Build interactive editorial showcase from live categories (with matched photography)
  const visualCards: ShowcaseCard[] =
    categories.length >= 2
      ? categories.slice(0, 4).map(([catName, items], idx) => {
          const minPrice = Math.min(...items.map((s) => Number(s.price)));
          const minPriceFormatted = formatCurrency(minPrice, currencyCode);
          return {
            title: catName,
            subtitle: `From ${minPriceFormatted}, ${items.length} ${items.length === 1 ? "service" : "services"}`,
            href: `#cat-${toSlug(catName)}`,
            image: pickCategoryImage(catName, idx),
            video: pickCategoryVideo(catName),
            minPriceFormatted,
            serviceCount: items.length,
            items: items.map((s) => ({
              id: s.id,
              name: s.name,
              priceFormatted: formatCurrency(Number(s.price), currencyCode),
              durationFormatted: formatDuration(s.duration_minutes),
            })),
          };
        })
      : FEATURE_SHOWCASE_CARDS.map((card) => ({
          title: card.title,
          subtitle: card.subtitle,
          href: "#menu",
          image: card.image,
          video: card.video,
          minPriceFormatted: null,
          serviceCount: 0,
          items: [],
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
            <Scissors
              aria-hidden="true"
              className="h-10 w-10 text-[var(--color-signal-terracotta)]"
              strokeWidth={1.5}
            />
            <div className="flex flex-col items-center gap-3">
              <p className="font-display font-semibold text-[clamp(1.75rem,3.4vw,2.75rem)] leading-[1.08] tracking-[-0.025em] text-warm-white max-w-[20ch]">
                Sharp cuts. Zero wait.{" "}
                <span className="text-[var(--color-signal-terracotta)]">
                  Walk out lighter.
                </span>
              </p>
              <p className="max-w-[42ch] text-[16px] sm:text-[17px] leading-[1.55] text-soft-oat/75">
                Your chair, your stylist, booked online in under a minute.
              </p>
            </div>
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
          {/* 2. Interactive Editorial Service Showcase (category-matched lookbook + live DB index) */}
          <section
            id="services"
            className="mx-auto max-w-[1440px] px-5 py-20 sm:px-10 sm:py-28 lg:px-16 scroll-mt-16"
          >
            <div
              data-editorial-reveal
              className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between mb-12 lg:mb-14"
            >
              <h2 className="font-display font-semibold text-[clamp(2.2rem,4.4vw,3.75rem)] leading-[1.02] tracking-[-0.03em] text-[var(--color-obsidian-espresso)] max-w-[16ch] min-w-0 break-words">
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
                  className="inline-flex h-10 items-center gap-2 rounded-full border border-[var(--color-obsidian-espresso)]/20 px-5 text-[13px] font-semibold text-[var(--color-obsidian-espresso)] hover:border-[var(--color-obsidian-espresso)] hover:bg-[var(--color-obsidian-espresso)] hover:text-warm-white transition-colors motion-reduce:transition-none"
                >
                  <span>Explore menu</span>
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </div>
            </div>

            <ServicesShowcase cards={visualCards} />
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
                        src="/images/ritual-lounge-v2.webp"
                        alt={`${salonName} interior lounge`}
                        className="h-full w-full object-cover scale-[1.18] will-change-transform"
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
          <section className="relative overflow-x-clip bg-[var(--color-obsidian-espresso)] py-10 sm:py-14 [contain:layout_paint]">
            <div
              data-marquee-track
              className="whitespace-nowrap will-change-transform inline-flex items-baseline gap-6 sm:gap-10 px-5 sm:px-12"
            >
              <span className="font-display font-semibold uppercase text-[clamp(2.9rem,8.4vw,7.6rem)] leading-none tracking-[-0.035em] text-warm-white">
                Experience
              </span>
              <span className="font-display font-semibold uppercase text-[clamp(2.9rem,8.4vw,7.6rem)] leading-none tracking-[-0.035em] text-[var(--color-signal-terracotta)]">
                {salonName}
              </span>
            </div>
          </section>

          {/* 5. Live Collapsible Service Menu Accordion (PostgreSQL-backed) */}
          <section
            id="menu"
            className="mx-auto max-w-[1440px] px-5 py-20 sm:px-10 sm:py-28 lg:px-16 scroll-mt-16"
          >
            <MenuAccordion
              categories={categories.map<MenuCategoryGroup>(
                ([categoryName, items]) => ({
                  slug: toSlug(categoryName),
                  name: categoryName,
                  items: items.map((svc) => ({
                    id: svc.id,
                    name: svc.name,
                    description: svc.description,
                    priceFormatted: formatCurrency(
                      Number(svc.price),
                      currencyCode,
                    ),
                    durationFormatted: formatDuration(svc.duration_minutes),
                  })),
                }),
              )}
            />
          </section>

          {/* 6. Dark Cinematic Stylists Showcase (HAUS dark band energy) */}
          {stylists.length > 0 ? (
            <section
              id="stylists"
              className="relative overflow-x-clip bg-[var(--color-obsidian-espresso)] text-warm-white scroll-mt-16"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full"
                style={{
                  background:
                    "radial-gradient(circle, rgba(226, 90, 43, 0.22) 0%, transparent 70%)",
                }}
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
                      className="grid gap-5 py-7 md:grid-cols-12 md:items-center md:gap-8"
                    >
                      <span className="md:col-span-1 font-display text-lg font-bold text-[var(--color-signal-terracotta)] tabular-nums">
                        {String(idx + 1).padStart(2, "0")}
                      </span>
                      <div className="md:col-span-4 flex items-center gap-4 min-w-0">
                        {emp.avatar_url ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={emp.avatar_url}
                            alt={emp.full_name}
                            width={68}
                            height={68}
                            loading="lazy"
                            className="h-16 w-16 sm:h-[68px] sm:w-[68px] shrink-0 rounded-full object-cover object-top ring-1 ring-warm-white/20 bg-warm-white/5"
                          />
                        ) : (
                          <div
                            aria-hidden="true"
                            className="flex h-16 w-16 sm:h-[68px] sm:w-[68px] shrink-0 items-center justify-center rounded-full bg-warm-white/[0.07] ring-1 ring-warm-white/15 font-display text-lg font-semibold text-soft-oat/80"
                          >
                            {emp.full_name
                              .trim()
                              .split(/\s+/)
                              .slice(0, 2)
                              .map((w) => w.charAt(0).toUpperCase())
                              .join("")}
                          </div>
                        )}
                        <div className="space-y-1 min-w-0">
                          <h3 className="font-display text-[clamp(1.6rem,2.6vw,2.25rem)] font-extrabold leading-none tracking-[-0.025em] text-warm-white truncate">
                            {emp.full_name}
                          </h3>
                          <p className="text-[13px] font-medium text-[var(--color-signal-terracotta)]">
                            {emp.title ?? "Stylist"}
                          </p>
                        </div>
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

          {/* 7. Closing Editorial Invitation — warm alabaster gallery print (no boxy black slab) */}
          <section className="relative overflow-x-clip bg-[var(--color-alabaster)]">
            <div className="mx-auto max-w-[1440px] px-5 py-24 sm:px-10 sm:py-32 lg:px-16">
              <div className="grid gap-12 lg:grid-cols-12 lg:items-center lg:gap-16">
                {/* Left: Monumental Display Typography & Direct Actions */}
                <div
                  data-editorial-reveal
                  className="lg:col-span-7 min-w-0 space-y-8"
                >
                  <h2 className="font-display font-semibold text-[clamp(2.9rem,6.4vw,5.4rem)] leading-[0.95] tracking-[-0.04em] text-[var(--color-obsidian-espresso)] max-w-[11ch]">
                    Your chair is{" "}
                    <span className="text-[var(--color-signal-terracotta)]">
                      waiting.
                    </span>
                  </h2>

                  <p className="max-w-[42ch] text-[16px] sm:text-[17.5px] leading-[1.6] text-muted-coffee">
                    Pick your service, stylist, and exact time slot online.
                    Instant confirmation with zero phone tag.
                  </p>

                  <div className="flex flex-wrap items-center gap-4 pt-1">
                    <Link
                      href="/booking"
                      className="group inline-flex h-13 items-center gap-2.5 rounded-[var(--radius-control)] bg-[var(--color-signal-terracotta)] px-7 text-[14.5px] font-bold text-warm-white hover:bg-[var(--color-signal-terracotta-hover)] transition-colors motion-reduce:transition-none"
                    >
                      <span>Book an appointment</span>
                      <ArrowUpRight
                        className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                        aria-hidden="true"
                      />
                    </Link>
                    <Link
                      href="/menu"
                      className="inline-flex h-13 items-center gap-2 rounded-[var(--radius-control)] border border-[var(--color-obsidian-espresso)]/22 px-7 text-[14.5px] font-semibold text-[var(--color-obsidian-espresso)] hover:border-[var(--color-obsidian-espresso)] hover:bg-[var(--color-obsidian-espresso)] hover:text-warm-white transition-colors motion-reduce:transition-none"
                    >
                      <span>View full menu</span>
                    </Link>
                  </div>

                  {/* Live studio metadata row separated by crisp single-pixel rule */}
                  <dl className="grid gap-4 border-t border-[var(--color-obsidian-espresso)]/15 pt-6 sm:grid-cols-3 text-[13.5px]">
                    <div className="space-y-1">
                      <dt className="text-[12px] font-medium text-muted-coffee">
                        Hours
                      </dt>
                      <dd className="font-semibold text-[var(--color-obsidian-espresso)] tabular-nums">
                        Tue–Sun, 10:00 – 19:30
                      </dd>
                    </div>
                    <div className="space-y-1">
                      <dt className="text-[12px] font-medium text-muted-coffee">
                        Studio
                      </dt>
                      <dd className="font-semibold text-[var(--color-obsidian-espresso)]">
                        {branchName}, {cityLabel}
                      </dd>
                    </div>
                    {salon?.phone ? (
                      <div className="space-y-1">
                        <dt className="text-[12px] font-medium text-muted-coffee">
                          Desk
                        </dt>
                        <dd className="font-semibold text-[var(--color-obsidian-espresso)] tabular-nums">
                          <a
                            href={`tel:${salon.phone}`}
                            className="hover:text-[var(--color-signal-terracotta)] transition-colors"
                          >
                            {salon.phone}
                          </a>
                        </dd>
                      </div>
                    ) : null}
                  </dl>
                </div>

                {/* Right: Interactive Live Chair Pass (replaces static photo) */}
                <div className="lg:col-span-5 min-w-0 flex justify-center lg:justify-end">
                  <ChairPassCard
                    salonName={salonName}
                    cityLabel={cityLabel}
                    services={services.map((s) => ({
                      id: s.id,
                      name: s.name,
                      priceFormatted: formatCurrency(
                        Number(s.price),
                        currencyCode,
                      ),
                      durationFormatted: formatDuration(s.duration_minutes),
                    }))}
                    stylists={stylists.map((emp) => ({
                      id: emp.id,
                      name: emp.full_name,
                      avatarUrl: emp.avatar_url,
                    }))}
                  />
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
