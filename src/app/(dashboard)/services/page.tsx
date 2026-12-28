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
        <h1 className="font-serif text-3xl sm:text-4xl font-medium tracking-[-0.02em] text-deep-espresso leading-tight">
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
