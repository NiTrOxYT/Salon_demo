import Link from "next/link";
import { ArrowRight, CheckCircle2, Database, Lock, Sparkles } from "lucide-react";
import { APP_CONFIG } from "@/config/app.config";
import { isDatabaseConfigured } from "@/lib/db/pool";
import { BrandMark } from "@/components/shared/BrandMark";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default function HomePage() {
  const dbConfigured = isDatabaseConfigured();

  return (
    <div className="min-h-dvh bg-ivory text-deep-espresso flex flex-col">
      <header className="border-b border-border/80 bg-warm-white/80 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 sm:px-8">
          <BrandMark />
          <div className="flex items-center gap-3">
            <Badge variant={dbConfigured ? "sage" : "warning"}>
              {dbConfigured ? "Database connected" : "Setup required"}
            </Badge>
            <Button asChild size="sm" variant="espresso">
              <Link href="/login">
                Sign In
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <section className="mx-auto max-w-6xl px-5 py-16 sm:px-8 sm:py-24">
          <div className="max-w-3xl space-y-6">
            <Badge variant="caramel">Phase 1 · Foundation Release</Badge>
            <h1 className="font-serif text-4xl sm:text-6xl font-semibold leading-[1.06] tracking-tight text-deep-espresso">
              The operating system for calm, profitable salons.
            </h1>
            <p className="text-base sm:text-lg leading-relaxed text-muted-coffee max-w-2xl">
              {APP_CONFIG.productName} is a multi-tenant salon management and
              business automation platform crafted for boutique salons. Built on
              Next.js, strict TypeScript, and tenant-isolated PostgreSQL.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Button asChild size="lg">
                <Link href="/login">
                  Open Salon Workspace
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <Link href="/booking">Online Booking Portal</Link>
              </Button>
              <Button asChild size="lg" variant="ghost">
                <Link href="/api/health">System Health JSON</Link>
              </Button>
            </div>
          </div>

          <div className="mt-14 grid gap-4 sm:grid-cols-3">
            <Card className="p-5 space-y-2.5">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#F5E9E0] text-caramel">
                <Lock className="h-4 w-4" aria-hidden="true" />
              </span>
              <h2 className="text-sm font-semibold text-deep-espresso">
                Tenant-Isolated Security
              </h2>
              <p className="text-xs leading-relaxed text-muted-coffee">
                Server-side sessions in PostgreSQL with scrypt password hashing
                and 6 business roles enforced on every request.
              </p>
            </Card>
            <Card className="p-5 space-y-2.5">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-success-soft text-[#536044]">
                <Sparkles className="h-4 w-4" aria-hidden="true" />
              </span>
              <h2 className="text-sm font-semibold text-deep-espresso">
                Phase 1 Ready Modules
              </h2>
              <p className="text-xs leading-relaxed text-muted-coffee">
                Live Owner Dashboard analytics, Service Catalogue with variants,
                and Salon Identity &amp; GST Settings.
              </p>
            </Card>
            <Card className="p-5 space-y-2.5">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-soft-oat text-deep-espresso">
                <Database className="h-4 w-4" aria-hidden="true" />
              </span>
              <h2 className="text-sm font-semibold text-deep-espresso">
                Full SaaS Schema
              </h2>
              <p className="text-xs leading-relaxed text-muted-coffee">
                37 normalized PostgreSQL tables with double-booking exclusion
                constraints and immutable financial ledgers.
              </p>
            </Card>
          </div>

          {!dbConfigured ? (
            <Card className="mt-8 border-[#EAD4B0] bg-warning-soft/70 p-5">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                <div className="space-y-1">
                  <h2 className="text-sm font-semibold text-[#5E3E14] flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    First-time setup checklist
                  </h2>
                  <p className="text-xs text-[#704A1A] leading-relaxed max-w-2xl">
                    Copy{" "}
                    <code className="rounded bg-warm-white px-1 font-mono text-[11px]">
                      .env.example
                    </code>{" "}
                    to{" "}
                    <code className="rounded bg-warm-white px-1 font-mono text-[11px]">
                      .env
                    </code>
                    , start the stack with{" "}
                    <code className="rounded bg-warm-white px-1 font-mono text-[11px]">
                      docker compose up -d --build
                    </code>
                    , and sign in with your salon owner account.
                  </p>
                </div>
              </div>
            </Card>
          ) : null}
        </section>
      </main>

      <footer className="border-t border-border/80 bg-soft-oat/40 py-5">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-5 text-xs text-muted-coffee sm:px-8">
          <span>
            {APP_CONFIG.companyName} · {APP_CONFIG.productName} v
            {APP_CONFIG.version}
          </span>
          <span>WhatsApp integration excluded from current scope</span>
        </div>
      </footer>
    </div>
  );
}
