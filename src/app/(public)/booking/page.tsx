import type { Metadata } from "next";
import { addDays, format } from "date-fns";
import { query } from "@/lib/db/pool";
import { getPublicSalon } from "@/lib/db/public-salon";
import { Card } from "@/components/ui/card";
import { PublicBookingClient } from "./PublicBookingClient";

export const metadata: Metadata = {
  title: "Book an Appointment",
};

export default async function PublicBookingPage() {
  const salon = await getPublicSalon();

  if (!salon) {
    return (
      <Card className="p-8 text-center">
        <h1 className="font-serif text-3xl font-semibold">Online Booking Unavailable</h1>
        <p className="mt-2 text-sm text-muted-coffee">
          No salon has public online booking enabled right now.
        </p>
      </Card>
    );
  }

  const [servicesRes, stylistsRes] = await Promise.all([
    query<{
      id: string;
      name: string;
      price: string;
      duration_minutes: number;
      category_name: string | null;
    }>(
      `SELECT s.id, s.name, s.price, s.duration_minutes, c.name AS category_name
       FROM public.services s
       LEFT JOIN public.service_categories c ON c.id = s.category_id
       WHERE s.salon_id = $1 AND s.is_active = true AND s.is_bookable_online = true
       ORDER BY c.sort_order ASC NULLS LAST, s.name ASC`,
      [salon.id],
    ),
    query<{ id: string; full_name: string; title: string | null }>(
      `SELECT id, full_name, title FROM public.employees
       WHERE salon_id = $1 AND is_active = true AND is_bookable = true
       ORDER BY full_name ASC`,
      [salon.id],
    ),
  ]);

  // Default to tomorrow so users see a full day of slots immediately
  const defaultDate = format(addDays(new Date(), 1), "yyyy-MM-dd");

  return (
    <div className="space-y-8">
      <div className="max-w-2xl space-y-2">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-caramel">
          Online Booking
        </p>
        <h1 className="font-serif text-4xl sm:text-5xl font-semibold leading-tight text-deep-espresso">
          Reserve your moment at {salon.name}.
        </h1>
        <p className="text-sm text-muted-coffee">
          Real-time availability, instant confirmation, and no double bookings.
        </p>
      </div>

      <PublicBookingClient
        salonSlug={salon.slug}
        salonName={salon.name}
        currencyCode={salon.currency_code}
        defaultDate={defaultDate}
        services={servicesRes.rows.map((s) => ({ ...s, price: Number(s.price) }))}
        stylists={stylistsRes.rows}
      />
    </div>
  );
}
