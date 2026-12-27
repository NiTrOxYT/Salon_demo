import { BrandMark } from "@/components/shared/BrandMark";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-dvh bg-ivory flex flex-col lg:grid lg:grid-cols-[1.05fr_1fr]">
      {/* Left Brand Panel */}
      <aside className="hidden lg:flex flex-col justify-between bg-soft-oat/75 border-r border-border p-10 xl:p-14">
        <BrandMark />
        <div className="max-w-md space-y-5">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-caramel">
            Premium Salon Operating System
          </p>
          <h1 className="font-serif text-4xl xl:text-5xl font-semibold leading-[1.1] text-deep-espresso">
            Quiet precision for every chair, guest, and invoice.
          </h1>
          <p className="text-sm leading-relaxed text-muted-coffee">
            AVENIQ SalonOS brings appointments, customer history, service
            catalogues, billing, and business intelligence into one serene,
            multi-tenant workspace.
          </p>
        </div>
        <div className="flex items-center gap-6 border-t border-border/80 pt-6 text-xs text-muted-coffee">
          <span>Tenant-isolated PostgreSQL</span>
          <span>Role-based security</span>
          <span>Phase 1 Foundation</span>
        </div>
      </aside>

      {/* Right Auth Form Panel */}
      <main className="flex flex-1 flex-col items-center justify-center px-5 py-10 sm:px-8">
        <div className="mb-8 lg:hidden">
          <BrandMark />
        </div>
        <div className="w-full max-w-md">{children}</div>
      </main>
    </div>
  );
}
