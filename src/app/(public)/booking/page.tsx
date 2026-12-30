import type { Metadata } from "next";
import { query } from "@/lib/db/pool";
import { getPublicSalon } from "@/lib/db/public-salon";
import { getCustomerSession } from "@/lib/auth/customer-session";
import { PublicBookingClient } from "./PublicBookingClient";

export const metadata: Metadata = {
  title: "Book an Appointment",
};

export default async function PublicBookingPage() {
  const salon = await getPublicSalon();

  if (!salon) {
    return (
      <div className="rounded-[var(--radius-outer)] border border-[var(--color-obsidian-espresso)]/15 bg-warm-white p-10 text-center max-w-lg mx-auto">
        <h1 className="font-display text-3xl font-semibold tracking-[-0.03em] text-[var(--color-obsidian-espresso)]">
          Online booking unavailable.
        </h1>
        <p className="mt-2 text-sm text-muted-coffee">
          No salon has public online booking enabled right now.
        </p>
      </div>
    );
  }

  const [servicesRes, stylistsRes, customer] = await Promise.all([
    query<{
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
       WHERE s.salon_id = $1 AND s.is_active = true AND s.is_bookable_online = true
       ORDER BY c.sort_order ASC NULLS LAST, s.name ASC`,
      [salon.id],
    ),
    query<{
      id: string;
      full_name: string;
      title: string | null;
      avatar_url: string | null;
    }>(
      `SELECT id, full_name, title,
              CASE
                WHEN avatar_url LIKE 'data:%'
                  THEN '/api/employees/' || id || '/avatar?v=' || left(md5(avatar_url), 10)
                ELSE avatar_url
              END AS avatar_url
       FROM public.employees
       WHERE salon_id = $1 AND is_active = true AND is_bookable = true
       ORDER BY full_name ASC`,
      [salon.id],
    ),
    getCustomerSession(),
  ]);

  const loggedInCustomer =
    customer && customer.salonId === salon.id
      ? {
          id: customer.id,
          fullName: customer.fullName,
          phone: customer.phone,
          email: customer.email,
          loyaltyPoints: customer.loyaltyPoints,
          preferredEmployeeId: customer.preferredEmployeeId,
        }
      : null;

  const fmtSalonDate = new Intl.DateTimeFormat("en-CA", {
    timeZone: salon.timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const now = new Date();
  const todayDate = fmtSalonDate.format(now);
  const tomorrowDate = fmtSalonDate.format(new Date(now.getTime() + 86_400_000));
  const cityLabel =
    salon.address?.split(",")[1]?.trim() ||
    salon.address?.split(",")[0]?.trim() ||
    "Studio";

  return (
    <div className="space-y-12">
      <div className="max-w-2xl space-y-3">
        <h1 className="font-display text-[clamp(2.6rem,5.4vw,4.4rem)] font-semibold leading-[0.96] tracking-[-0.04em] text-[var(--color-obsidian-espresso)]">
          Book your{" "}
          <span className="text-[var(--color-signal-terracotta)]">chair.</span>
        </h1>
        <p className="text-[15.5px] leading-[1.6] text-muted-coffee max-w-[48ch]">
          Live availability at {salon.name}. Instant confirmation with zero
          phone tag.
        </p>
      </div>

      <PublicBookingClient
        salonSlug={salon.slug}
        salonName={salon.name}
        cityLabel={cityLabel}
        currencyCode={salon.currency_code}
        todayDate={todayDate}
        tomorrowDate={tomorrowDate}
        defaultDate={tomorrowDate}
        services={servicesRes.rows.map((s) => ({ ...s, price: Number(s.price) }))}
        stylists={stylistsRes.rows}
        loggedInCustomer={loggedInCustomer}
      />
    </div>
  );
}
