import Link from "next/link";
import { ArrowUpRight, Clock, Mail, MapPin, Phone } from "lucide-react";
import { FooterWordmark } from "./FooterWordmark";

interface SalonFooterProps {
  id?: string;
  salonName: string;
  branchName?: string | null;
  address?: string | null;
  phone?: string | null;
  email?: string | null;
  year: number;
}

export function SalonFooter({
  id,
  salonName,
  branchName,
  address,
  phone,
  email,
  year,
}: SalonFooterProps) {
  return (
    <footer
      id={id}
      className="relative overflow-x-clip bg-[var(--color-obsidian-espresso)] text-warm-white scroll-mt-16"
    >
      <div className="mx-auto max-w-[1440px] px-5 pt-16 pb-10 sm:px-10 sm:pt-20 lg:px-16">
        {/* Top grid: Brand statement + CTA | Explore | Visit & Hours */}
        <div className="grid gap-12 lg:grid-cols-12 lg:gap-10">
          {/* Brand & primary booking CTA */}
          <div className="lg:col-span-5 space-y-6">
            <Link
              href="/"
              aria-label={salonName}
              className="inline-flex items-center gap-3 hover:opacity-85 transition-opacity"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/salon-mark-light.webp"
                alt={salonName}
                width={44}
                height={44}
                loading="lazy"
                className="h-11 w-11 shrink-0 object-contain"
              />
              <span className="font-display text-lg font-bold tracking-[-0.02em] text-warm-white">
                {salonName}
              </span>
            </Link>

            <p className="max-w-[34ch] text-[15px] leading-[1.6] text-soft-oat/70">
              Quiet chairs, sharp cuts, and skin rituals booked online with zero
              phone tag.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/booking"
                className="inline-flex h-11 items-center gap-2 rounded-[var(--radius-control)] bg-[var(--color-signal-terracotta)] px-5 text-[13.5px] font-bold text-warm-white hover:bg-[var(--color-signal-terracotta-hover)] transition-colors"
              >
                <span>Book a chair</span>
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href="/menu"
                className="inline-flex h-11 items-center rounded-[var(--radius-control)] border border-warm-white/20 px-5 text-[13.5px] font-medium text-warm-white hover:border-warm-white/55 transition-colors"
              >
                Explore menu
              </Link>
            </div>
          </div>

          {/* Link & Studio details columns */}
          <div className="lg:col-span-7 grid gap-10 sm:grid-cols-3">
            <div className="space-y-4">
              <h3 className="text-[12px] font-semibold uppercase tracking-[0.1em] text-soft-oat/45">
                Explore
              </h3>
              <ul className="space-y-2.5 text-[14px] text-soft-oat/80">
                <li>
                  <Link
                    href="/menu"
                    className="hover:text-[var(--color-signal-terracotta)] transition-colors"
                  >
                    Services menu
                  </Link>
                </li>
                <li>
                  <Link
                    href="/stylists"
                    className="hover:text-[var(--color-signal-terracotta)] transition-colors"
                  >
                    Our stylists
                  </Link>
                </li>
                <li>
                  <Link
                    href="/booking"
                    className="hover:text-[var(--color-signal-terracotta)] transition-colors"
                  >
                    Online booking
                  </Link>
                </li>
                <li>
                  <Link
                    href="/account"
                    className="hover:text-[var(--color-signal-terracotta)] transition-colors"
                  >
                    Customer account
                  </Link>
                </li>
              </ul>
            </div>

            <div className="space-y-4">
              <h3 className="text-[12px] font-semibold uppercase tracking-[0.1em] text-soft-oat/45">
                Studio
              </h3>
              <ul className="space-y-3 text-[13.5px] text-soft-oat/80">
                {address ? (
                  <li className="flex items-start gap-2.5">
                    <MapPin
                      className="h-4 w-4 shrink-0 mt-0.5 text-[var(--color-signal-terracotta)]"
                      aria-hidden="true"
                    />
                    <span className="leading-[1.5]">
                      {branchName &&
                      !address
                        .toLowerCase()
                        .startsWith(branchName.toLowerCase())
                        ? `${branchName}, `
                        : ""}
                      {address}
                    </span>
                  </li>
                ) : null}
                {phone ? (
                  <li className="flex items-center gap-2.5">
                    <Phone
                      className="h-4 w-4 shrink-0 text-[var(--color-signal-terracotta)]"
                      aria-hidden="true"
                    />
                    <a
                      href={`tel:${phone}`}
                      className="tabular-nums hover:text-[var(--color-signal-terracotta)] transition-colors"
                    >
                      {phone}
                    </a>
                  </li>
                ) : null}
                {email ? (
                  <li className="flex items-start gap-2.5">
                    <Mail
                      className="h-4 w-4 shrink-0 mt-0.5 text-[var(--color-signal-terracotta)]"
                      aria-hidden="true"
                    />
                    <a
                      href={`mailto:${email}`}
                      className="break-all hover:text-[var(--color-signal-terracotta)] transition-colors"
                    >
                      {email}
                    </a>
                  </li>
                ) : null}
              </ul>
            </div>

            <div className="space-y-4">
              <h3 className="text-[12px] font-semibold uppercase tracking-[0.1em] text-soft-oat/45">
                Hours
              </h3>
              <div className="space-y-2.5 text-[13.5px] text-soft-oat/80">
                <p className="flex items-start gap-2.5">
                  <Clock
                    className="h-4 w-4 shrink-0 mt-0.5 text-[var(--color-signal-terracotta)]"
                    aria-hidden="true"
                  />
                  <span className="tabular-nums leading-[1.55]">
                    Tue–Sun
                    <br />
                    10:00 – 19:30
                  </span>
                </p>
                <p className="pl-[26px] text-soft-oat/50">Monday closed</p>
              </div>
              <div className="pt-2">
                <Link
                  href="/login"
                  className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-warm-white underline decoration-warm-white/35 underline-offset-4 hover:text-[var(--color-signal-terracotta)] hover:decoration-[var(--color-signal-terracotta)] transition-colors"
                >
                  <span>Staff sign in</span>
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </div>

        {/* Auto-fitted single-line ShinyText wordmark centerpiece */}
        <FooterWordmark text={salonName} />

        {/* Bottom legal & attribution rail */}
        <div className="flex flex-col gap-3 border-t border-warm-white/12 pt-6 text-[12.5px] text-soft-oat/55 sm:flex-row sm:items-center sm:justify-between">
          <p className="tabular-nums">
            © {year} {salonName}. All rights reserved.
          </p>
          <p>
            Powered by{" "}
            <a
              href="https://theaveniq.site"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-warm-white underline decoration-warm-white/35 underline-offset-4 hover:text-[var(--color-signal-terracotta)] hover:decoration-[var(--color-signal-terracotta)] transition-colors"
            >
              Aveniq
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
}
