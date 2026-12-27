import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/permissions/check-permission";
import { getInvoiceDetail, InvoiceDetailClient } from "@/features/billing";

export const metadata: Metadata = {
  title: "Invoice Detail",
};

export default async function InvoiceDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await requireSession();
  const { id } = await params;

  const isUuid =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
  if (!isUuid) notFound();

  const invoice = await getInvoiceDetail(session.salonId, id);
  if (!invoice) notFound();

  return (
    <div className="space-y-5">
      <div className="print:hidden">
        <Link
          href="/billing"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-caramel hover:underline mb-2"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to POS &amp; Billing
        </Link>
        <h1 className="font-serif text-3xl font-semibold text-deep-espresso">
          Invoice {invoice.invoice_number}
        </h1>
      </div>

      <InvoiceDetailClient
        invoice={invoice}
        canManage={hasPermission(session.role, "billing:manage")}
        canRefund={hasPermission(session.role, "billing:refund")}
      />
    </div>
  );
}
