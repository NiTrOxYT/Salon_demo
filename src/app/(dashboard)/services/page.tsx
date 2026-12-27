import type { Metadata } from "next";
import { requireSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/permissions/check-permission";
import {
  listServiceCategories,
  listServices,
  ServiceCatalogueClient,
} from "@/features/services";

export const metadata: Metadata = {
  title: "Services",
};

export default async function ServicesPage() {
  const session = await requireSession();
  const canManage = hasPermission(session.role, "services:manage");

  const [services, categories] = await Promise.all([
    listServices(session.salonId),
    listServiceCategories(session.salonId),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-caramel">
          Catalogue Management
        </p>
        <h1 className="mt-1 font-serif text-3xl sm:text-4xl font-semibold text-deep-espresso leading-tight">
          Services &amp; Pricing
        </h1>
        <p className="mt-1 text-xs text-muted-coffee">
          Configure categories, treatments, durations, buffer times, commission
          overrides, and pricing variants without developer involvement.
        </p>
      </div>

      <ServiceCatalogueClient
        services={services}
        categories={categories}
        currencyCode={session.currencyCode}
        canManage={canManage}
      />
    </div>
  );
}
