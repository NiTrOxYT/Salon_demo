"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Archive,
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  Loader2,
  Plus,
  Receipt,
  Search,
  Trash2,
} from "lucide-react";
import { updateAppointmentStatusAction } from "@/features/appointments/actions/appointment.actions";
import {
  createInvoiceAction,
  deleteInvoiceAction,
} from "../actions/billing.actions";
import { calculateInvoiceTotals } from "../services/billing-math";
import type {
  BillableAppointment,
  BillingDefaults,
  InvoiceSummary,
} from "../types/billing.types";
import type {
  BookableEmployee,
  SelectableCustomer,
  SelectableService,
} from "@/features/appointments/types/appointment.types";
import { formatCurrency } from "@/lib/formatting/currency";
import { formatShortDate } from "@/lib/formatting/dates";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { EmptyState } from "@/components/shared/EmptyState";

const STATUS_BADGE: Record<
  InvoiceSummary["status"],
  "neutral" | "caramel" | "sage" | "warning" | "danger"
> = {
  draft: "neutral",
  issued: "warning",
  partially_paid: "caramel",
  paid: "sage",
  void: "neutral",
  refunded: "danger",
};

const OPEN_STATUSES = new Set<InvoiceSummary["status"]>([
  "draft",
  "issued",
  "partially_paid",
]);

type BilledSort =
  | "newest"
  | "oldest"
  | "amount_desc"
  | "amount_asc"
  | "invoice_asc"
  | "customer_asc";

type BilledDateRange = "all" | "today" | "7d" | "30d" | "this_month";

interface DraftLine {
  key: string;
  item_type: "service" | "product" | "other";
  reference_id: string | null;
  employee_id: string;
  description: string;
  quantity: number;
  unit_price: number;
  discount_amount: number;
}

interface BillingClientProps {
  invoices: InvoiceSummary[];
  billableAppointments: BillableAppointment[];
  customers: SelectableCustomer[];
  employees: BookableEmployee[];
  services: SelectableService[];
  defaults: BillingDefaults;
  currencyCode: string;
  timezone: string;
  canManage: boolean;
}

const PIPELINE_STAGES: Array<{
  key: BillableAppointment["status"];
  label: string;
  description: string;
  nextStatus?: "in_service" | "completed";
  nextLabel?: string;
}> = [
  {
    key: "checked_in",
    label: "Checked in",
    description: "Arrived at front desk",
    nextStatus: "in_service",
    nextLabel: "Start service",
  },
  {
    key: "in_service",
    label: "In service",
    description: "Currently in chair",
    nextStatus: "completed",
    nextLabel: "Mark completed",
  },
  {
    key: "completed",
    label: "Ready to bill",
    description: "Awaiting invoice",
  },
];

function formatSlotTime(iso: string, timezone: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: timezone,
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(iso));
}

function getBilledCutoffMs(range: BilledDateRange): number | null {
  if (range === "all") return null;
  const now = new Date();
  if (range === "today") {
    return new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  }
  if (range === "7d") return now.getTime() - 7 * 86_400_000;
  if (range === "30d") return now.getTime() - 30 * 86_400_000;
  return new Date(now.getFullYear(), now.getMonth(), 1).getTime();
}

export function BillingClient({
  invoices,
  billableAppointments,
  customers,
  employees,
  services,
  defaults,
  currencyCode,
  timezone,
  canManage,
}: BillingClientProps) {
  const router = useRouter();
  const [view, setView] = useState<"active" | "billed">("active");
  const [posOpen, setPosOpen] = useState(false);
  const [customerId, setCustomerId] = useState("");
  const [appointmentId, setAppointmentId] = useState("");
  const [discountAmount, setDiscountAmount] = useState(0);
  const [taxRate, setTaxRate] = useState(
    defaults.tax_enabled ? defaults.default_tax_rate : 0,
  );
  const [notes, setNotes] = useState("");
  const [lines, setLines] = useState<DraftLine[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [advancingId, setAdvancingId] = useState<string | null>(null);
  const [activePipelineStage, setActivePipelineStage] = useState<
    BillableAppointment["status"] | null
  >(null);
  const [detailAppt, setDetailAppt] = useState<BillableAppointment | null>(null);
  const [stageError, setStageError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Already-billed filters & sorting
  const [billedSearch, setBilledSearch] = useState("");
  const [billedStatus, setBilledStatus] = useState<"all" | "paid" | "refunded" | "void">("all");
  const [billedDate, setBilledDate] = useState<BilledDateRange>("all");
  const [billedSort, setBilledSort] = useState<BilledSort>("newest");

  // Delete confirmation dialog state
  const [deleteTarget, setDeleteTarget] = useState<InvoiceSummary | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const money = (v: number) => formatCurrency(v, currencyCode);
  const totals = calculateInvoiceTotals(lines, discountAmount, taxRate);

  const openInvoices = useMemo(
    () => invoices.filter((inv) => OPEN_STATUSES.has(inv.status)),
    [invoices],
  );
  const alreadyBilledInvoices = useMemo(
    () => invoices.filter((inv) => !OPEN_STATUSES.has(inv.status)),
    [invoices],
  );

  const filteredBilled = useMemo(() => {
    const q = billedSearch.trim().toLowerCase();
    const cutoffMs = getBilledCutoffMs(billedDate);

    const list = alreadyBilledInvoices.filter((inv) => {
      if (billedStatus !== "all" && inv.status !== billedStatus) return false;
      if (cutoffMs !== null && new Date(inv.created_at).getTime() < cutoffMs) {
        return false;
      }
      if (q) {
        const hay = `${inv.invoice_number} ${inv.customer_name ?? "walk-in guest"}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const sorted = [...list];
    sorted.sort((a, b) => {
      switch (billedSort) {
        case "oldest":
          return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
        case "amount_desc":
          return b.total_amount - a.total_amount;
        case "amount_asc":
          return a.total_amount - b.total_amount;
        case "invoice_asc":
          return a.invoice_number.localeCompare(b.invoice_number);
        case "customer_asc":
          return (a.customer_name ?? "Walk-in guest").localeCompare(
            b.customer_name ?? "Walk-in guest",
          );
        case "newest":
        default:
          return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      }
    });
    return sorted;
  }, [alreadyBilledInvoices, billedSearch, billedStatus, billedDate, billedSort]);

  const billedSummary = useMemo(() => {
    let total = 0;
    let refunded = 0;
    for (const inv of filteredBilled) {
      if (inv.status !== "void") total += inv.total_amount;
      refunded += inv.amount_refunded;
    }
    return { total, refunded };
  }, [filteredBilled]);

  function openBlankPos() {
    setAppointmentId("");
    setCustomerId(customers[0]?.id ?? "");
    setDiscountAmount(0);
    setTaxRate(defaults.tax_enabled ? defaults.default_tax_rate : 0);
    setNotes("");
    setError(null);
    setLines(
      services[0]
        ? [
            {
              key: crypto.randomUUID(),
              item_type: "service",
              reference_id: services[0].id,
              employee_id: employees[0]?.id ?? "",
              description: services[0].name,
              quantity: 1,
              unit_price: services[0].price,
              discount_amount: 0,
            },
          ]
        : [],
    );
    setPosOpen(true);
  }

  function openFromAppointment(appt: BillableAppointment) {
    setAppointmentId(appt.id);
    setCustomerId(appt.customer_id ?? "");
    setDiscountAmount(0);
    setTaxRate(defaults.tax_enabled ? defaults.default_tax_rate : 0);
    setNotes("");
    setError(null);
    setLines(
      appt.services.map((s) => ({
        key: crypto.randomUUID(),
        item_type: "service",
        reference_id: s.service_id,
        employee_id: s.employee_id ?? appt.employee_id ?? "",
        description: s.service_name,
        quantity: 1,
        unit_price: s.price,
        discount_amount: 0,
      })),
    );
    setPosOpen(true);
  }

  async function handleAdvanceStage(
    apptId: string,
    nextStatus: "in_service" | "completed",
  ) {
    setStageError(null);
    setAdvancingId(apptId);
    try {
      const res = await updateAppointmentStatusAction(apptId, nextStatus);
      if (!res.success) {
        setStageError(res.error ?? "Could not update appointment stage.");
        return;
      }
      setDetailAppt(null);
      router.refresh();
    } finally {
      setAdvancingId(null);
    }
  }

  function addLine(type: "service" | "product") {
    const svc = type === "service" ? services[0] : undefined;
    setLines((prev) => [
      ...prev,
      {
        key: crypto.randomUUID(),
        item_type: type,
        reference_id: svc?.id ?? null,
        employee_id: employees[0]?.id ?? "",
        description: svc ? svc.name : "",
        quantity: 1,
        unit_price: svc ? svc.price : 0,
        discount_amount: 0,
      },
    ]);
  }

  function updateLine(key: string, patch: Partial<DraftLine>) {
    setLines((prev) => prev.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleteError(null);
    setDeleting(true);
    try {
      const res = await deleteInvoiceAction(deleteTarget.id);
      if (!res.success) {
        setDeleteError(res.error ?? "Could not delete invoice.");
        return;
      }
      setDeleteTarget(null);
      router.refresh();
    } finally {
      setDeleting(false);
    }
  }

  async function handleCreateInvoice(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await createInvoiceAction({
        customer_id: customerId || "",
        appointment_id: appointmentId || "",
        discount_amount: discountAmount,
        tax_rate: taxRate,
        notes,
        items: lines.map((l) => ({
          item_type: l.item_type,
          reference_id: l.reference_id,
          employee_id: l.employee_id || null,
          description: l.description,
          quantity: l.quantity,
          unit_price: l.unit_price,
          discount_amount: l.discount_amount,
        })),
      });
      if (!res.success || !res.data) {
        setError(res.error ?? "Could not generate invoice.");
        return;
      }
      setPosOpen(false);
      router.push(`/billing/invoices/${res.data.id}`);
    } finally {
      setSubmitting(false);
    }
  }

  const selectClass =
    "h-9 appearance-none rounded-[var(--radius-control)] border border-[var(--color-obsidian-espresso)]/18 bg-warm-white pl-3 pr-8 text-[12.5px] font-medium text-[var(--color-obsidian-espresso)] transition-[border-color] duration-150 focus:border-[var(--color-signal-terracotta)] focus:outline-none cursor-pointer";

  return (
    <div className="space-y-6">
      {/* Top Action & View Switcher Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {view === "active" ? (
            <Button
              type="button"
              variant="outline"
              onClick={() => setView("billed")}
            >
              <Archive className="h-4 w-4" aria-hidden="true" />
              <span>Already billed ({alreadyBilledInvoices.length})</span>
            </Button>
          ) : (
            <Button
              type="button"
              variant="outline"
              onClick={() => setView("active")}
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Back to active billing</span>
            </Button>
          )}

          <p className="hidden sm:inline text-xs text-muted-coffee pl-1 tabular-nums">
            {view === "active"
              ? `${billableAppointments.length} in pipeline · ${openInvoices.length} open invoice(s)`
              : `${filteredBilled.length} of ${alreadyBilledInvoices.length} billed entries`}
          </p>
        </div>

        {canManage ? (
          <Button type="button" onClick={openBlankPos}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            New walk-in invoice
          </Button>
        ) : null}
      </div>

      {view === "active" ? (
        <>
          {/* Active Billing Pipeline: compact numbers until clicked */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <h2 className="font-display text-[19px] font-semibold tracking-[-0.02em] text-[var(--color-obsidian-espresso)]">
                  Active billing pipeline
                </h2>
                <p className="text-[12.5px] text-muted-coffee">
                  Click any stage to inspect guests and bill them.
                </p>
              </div>
              {stageError ? (
                <p role="alert" className="text-xs font-medium text-danger">
                  {stageError}
                </p>
              ) : null}
            </div>

            <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
              {PIPELINE_STAGES.map((stage) => {
                const items = billableAppointments.filter(
                  (a) => a.status === stage.key,
                );
                const isSelected = activePipelineStage === stage.key;
                const isReady = stage.key === "completed";
                return (
                  <button
                    key={stage.key}
                    type="button"
                    aria-expanded={isSelected}
                    onClick={() =>
                      setActivePipelineStage((curr) =>
                        curr === stage.key ? null : stage.key,
                      )
                    }
                    className={`flex flex-col justify-between rounded-[var(--radius-outer)] border p-3.5 sm:p-5 text-left transition-[background-color,border-color] duration-150 cursor-pointer ${
                      isSelected
                        ? "border-[var(--color-obsidian-espresso)] bg-[var(--color-obsidian-espresso)] text-warm-white shadow-[var(--shadow-elevated)]"
                        : isReady && items.length > 0
                          ? "border-[var(--color-signal-terracotta)]/45 bg-warm-white text-[var(--color-obsidian-espresso)] hover:border-[var(--color-signal-terracotta)]"
                          : "border-[var(--color-obsidian-espresso)]/12 bg-warm-white text-[var(--color-obsidian-espresso)] hover:border-[var(--color-obsidian-espresso)]/35"
                    }`}
                  >
                    <span
                      className={`text-[12px] sm:text-[13px] font-semibold ${
                        isSelected ? "text-soft-oat/75" : "text-muted-coffee"
                      }`}
                    >
                      {stage.label}
                    </span>
                    <span
                      className={`mt-2 font-display text-[clamp(1.75rem,3.6vw,2.6rem)] font-bold leading-none tracking-[-0.035em] tabular-nums ${
                        isSelected && isReady
                          ? "text-[var(--color-signal-terracotta)]"
                          : ""
                      }`}
                    >
                      {items.length}
                    </span>
                    <span
                      className={`mt-2 hidden sm:block text-[11.5px] ${
                        isSelected ? "text-soft-oat/60" : "text-muted-coffee/80"
                      }`}
                    >
                      {isSelected ? "Click to collapse" : "Click to view entries"}
                    </span>
                  </button>
                );
              })}
            </div>

            {activePipelineStage ? (() => {
              const stageMeta = PIPELINE_STAGES.find(
                (s) => s.key === activePipelineStage,
              )!;
              const items = billableAppointments.filter(
                (a) => a.status === activePipelineStage,
              );
              return (
                <section className="rounded-[var(--radius-outer)] border border-[var(--color-obsidian-espresso)]/12 bg-warm-white overflow-hidden">
                  <div className="flex items-center justify-between gap-2 border-b border-[var(--color-obsidian-espresso)]/10 px-5 py-3.5">
                    <div>
                      <h3 className="font-display text-[16px] font-semibold text-[var(--color-obsidian-espresso)]">
                        {stageMeta.label} ({items.length})
                      </h3>
                      <p className="text-[12px] text-muted-coffee">
                        Click a guest to view full details and billing actions.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActivePipelineStage(null)}
                      className="text-[12px] font-semibold text-muted-coffee hover:text-[var(--color-obsidian-espresso)] cursor-pointer"
                    >
                      Close
                    </button>
                  </div>

                  {items.length === 0 ? (
                    <p className="px-5 py-8 text-center text-[13px] text-muted-coffee">
                      No guests in {stageMeta.label.toLowerCase()}.
                    </p>
                  ) : (
                    <ul className="divide-y divide-[var(--color-obsidian-espresso)]/8">
                      {items.map((appt) => (
                        <li key={appt.id}>
                          <button
                            type="button"
                            onClick={() => setDetailAppt(appt)}
                            className="flex w-full items-center justify-between gap-3 px-5 py-3 text-left hover:bg-[var(--color-alabaster)]/70 transition-colors cursor-pointer"
                          >
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-[13.5px] font-semibold text-[var(--color-obsidian-espresso)]">
                                {appt.customer_name}
                              </p>
                              <p className="truncate text-[12px] text-muted-coffee tabular-nums">
                                {formatSlotTime(appt.starts_at, timezone)}
                                {appt.employee_name
                                  ? `, ${appt.employee_name}`
                                  : ""}
                              </p>
                            </div>
                            <span className="shrink-0 text-[13px] font-semibold tabular-nums text-[var(--color-obsidian-espresso)]">
                              {money(appt.booked_total)}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              );
            })() : null}
          </section>

          {/* Open / Unpaid Invoices Only (already billed entries hidden behind button) */}
          <Card className="overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-5 py-3.5">
              <div>
                <h2 className="font-display text-[17px] font-semibold tracking-[-0.02em] text-[var(--color-obsidian-espresso)]">
                  Open invoices awaiting payment
                </h2>
                <p className="text-[12px] text-muted-coffee">
                  Settled, refunded, and voided invoices live in Already billed.
                </p>
              </div>
              {alreadyBilledInvoices.length > 0 ? (
                <button
                  type="button"
                  onClick={() => setView("billed")}
                  className="text-xs font-semibold text-[var(--color-signal-terracotta)] hover:underline cursor-pointer"
                >
                  View {alreadyBilledInvoices.length} billed
                </button>
              ) : null}
            </div>

            {openInvoices.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={Receipt}
                  title="No open unpaid invoices"
                  description="All issued invoices are settled. Generate a bill from the pipeline above or start a new walk-in invoice."
                  action={
                    canManage ? (
                      <Button type="button" onClick={openBlankPos}>
                        <Plus className="h-4 w-4" aria-hidden="true" />
                        New walk-in invoice
                      </Button>
                    ) : null
                  }
                />
              </div>
            ) : (
              <div
                tabIndex={0}
                role="region"
                aria-label="Open invoices table"
                className="responsive-table-wrapper"
              >
                <table className="responsive-table text-sm">
                  <thead className="bg-soft-oat/60 text-left text-[11px] font-semibold text-muted-coffee">
                    <tr>
                      <th scope="col" className="px-5 py-3 border-b border-border">
                        Invoice
                      </th>
                      <th scope="col" className="px-4 py-3 border-b border-border">
                        Customer
                      </th>
                      <th scope="col" className="px-4 py-3 border-b border-border">
                        Status
                      </th>
                      <th scope="col" className="px-4 py-3 border-b border-border">
                        Total
                      </th>
                      <th scope="col" className="px-4 py-3 border-b border-border">
                        Balance due
                      </th>
                      <th scope="col" className="px-5 py-3 border-b border-border text-right">
                        Action
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/70">
                    {openInvoices.map((inv) => {
                      const balance = Math.max(0, inv.total_amount - inv.amount_paid);
                      return (
                        <tr key={inv.id} className="hover:bg-ivory/60 transition-colors">
                          <th scope="row" className="px-5 py-3.5 text-left">
                            <Link
                              href={`/billing/invoices/${inv.id}`}
                              className="font-semibold text-deep-espresso hover:text-caramel"
                            >
                              {inv.invoice_number}
                            </Link>
                            <p className="text-[11px] font-normal text-muted-coffee">
                              {formatShortDate(inv.created_at)}
                            </p>
                          </th>
                          <td data-label="Customer" className="px-4 py-3.5 text-muted-coffee">
                            {inv.customer_name ?? "Walk-in guest"}
                          </td>
                          <td data-label="Status" className="px-4 py-3.5">
                            <Badge variant={STATUS_BADGE[inv.status]}>
                              {inv.status.replace("_", " ")}
                            </Badge>
                          </td>
                          <td data-label="Total" className="px-4 py-3.5 font-semibold tabular-nums">
                            {money(inv.total_amount)}
                          </td>
                          <td data-label="Balance due" className="px-4 py-3.5 text-xs tabular-nums">
                            <span className="font-semibold text-warning">
                              {money(balance)} due
                            </span>
                            {inv.amount_paid > 0 ? (
                              <span className="block text-[#435036]">
                                {money(inv.amount_paid)} paid
                              </span>
                            ) : null}
                          </td>
                          <td data-label="Action" className="px-5 py-3.5 text-right">
                            <div className="inline-flex items-center justify-end gap-1.5">
                              <Button asChild size="sm">
                                <Link href={`/billing/invoices/${inv.id}`}>
                                  Collect payment
                                </Link>
                              </Button>
                              {canManage ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setDeleteError(null);
                                    setDeleteTarget(inv);
                                  }}
                                  aria-label={`Delete invoice ${inv.invoice_number}`}
                                  title="Delete bill"
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-control)] border border-[var(--color-obsidian-espresso)]/12 text-muted-coffee hover:border-[#E7C0B8] hover:bg-danger-soft hover:text-danger transition-colors cursor-pointer"
                                >
                                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                </button>
                              ) : null}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </>
      ) : (
        /* Already Billed Ledger with full Search, Status, Date & Sort Controls */
        <Card className="overflow-hidden">
          <div className="space-y-4 border-b border-border p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-[19px] font-semibold tracking-[-0.02em] text-[var(--color-obsidian-espresso)]">
                  Already billed invoices
                </h2>
                <p className="text-[12.5px] text-muted-coffee tabular-nums">
                  {filteredBilled.length} entries · Billed{" "}
                  <strong className="text-[var(--color-obsidian-espresso)]">
                    {money(billedSummary.total)}
                  </strong>
                  {billedSummary.refunded > 0 ? (
                    <>
                      {" "}
                      · Refunded{" "}
                      <strong className="text-danger">
                        {money(billedSummary.refunded)}
                      </strong>
                    </>
                  ) : null}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative min-w-[200px] flex-1 max-w-xs">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-coffee"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  aria-label="Search billed invoices"
                  placeholder="Search invoice # or customer"
                  value={billedSearch}
                  onChange={(e) => setBilledSearch(e.target.value)}
                  className="h-9 w-full rounded-[var(--radius-control)] border border-[var(--color-obsidian-espresso)]/18 bg-warm-white pl-8 pr-3 text-[12.5px] text-[var(--color-obsidian-espresso)] placeholder:text-muted-coffee/70 focus:border-[var(--color-signal-terracotta)] focus:outline-none"
                />
              </div>

              <div className="relative flex items-center">
                <select
                  aria-label="Filter by status"
                  value={billedStatus}
                  onChange={(e) =>
                    setBilledStatus(e.target.value as typeof billedStatus)
                  }
                  className={selectClass}
                >
                  <option value="all">All billed statuses</option>
                  <option value="paid">Paid</option>
                  <option value="refunded">Refunded</option>
                  <option value="void">Void</option>
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-2.5 h-3.5 w-3.5 text-muted-coffee"
                  aria-hidden="true"
                />
              </div>

              <div className="relative flex items-center">
                <select
                  aria-label="Filter by date"
                  value={billedDate}
                  onChange={(e) =>
                    setBilledDate(e.target.value as BilledDateRange)
                  }
                  className={selectClass}
                >
                  <option value="all">All dates</option>
                  <option value="today">Today</option>
                  <option value="7d">Last 7 days</option>
                  <option value="30d">Last 30 days</option>
                  <option value="this_month">This month</option>
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-2.5 h-3.5 w-3.5 text-muted-coffee"
                  aria-hidden="true"
                />
              </div>

              <div className="relative flex items-center">
                <select
                  aria-label="Sort billed invoices"
                  value={billedSort}
                  onChange={(e) => setBilledSort(e.target.value as BilledSort)}
                  className={selectClass}
                >
                  <option value="newest">Sort: Newest first</option>
                  <option value="oldest">Sort: Oldest first</option>
                  <option value="amount_desc">Sort: Amount high to low</option>
                  <option value="amount_asc">Sort: Amount low to high</option>
                  <option value="invoice_asc">Sort: Invoice # (A–Z)</option>
                  <option value="customer_asc">Sort: Customer (A–Z)</option>
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-2.5 h-3.5 w-3.5 text-muted-coffee"
                  aria-hidden="true"
                />
              </div>
            </div>
          </div>

          {filteredBilled.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={Archive}
                title="No matching billed invoices"
                description="Try clearing search or changing the status or date filter."
              />
            </div>
          ) : (
            <div
              tabIndex={0}
              role="region"
              aria-label="Already billed invoices table"
              className="responsive-table-wrapper"
            >
              <table className="responsive-table text-sm">
                <thead className="bg-soft-oat/60 text-left text-[11px] font-semibold text-muted-coffee">
                  <tr>
                    <th scope="col" className="px-5 py-3 border-b border-border">
                      Invoice
                    </th>
                    <th scope="col" className="px-4 py-3 border-b border-border">
                      Customer
                    </th>
                    <th scope="col" className="px-4 py-3 border-b border-border">
                      Status
                    </th>
                    <th scope="col" className="px-4 py-3 border-b border-border">
                      Total
                    </th>
                    <th scope="col" className="px-4 py-3 border-b border-border">
                      Settlement
                    </th>
                    <th scope="col" className="px-5 py-3 border-b border-border text-right">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {filteredBilled.map((inv) => (
                    <tr key={inv.id} className="hover:bg-ivory/60 transition-colors">
                      <th scope="row" className="px-5 py-3.5 text-left">
                        <Link
                          href={`/billing/invoices/${inv.id}`}
                          className="font-semibold text-deep-espresso hover:text-caramel"
                        >
                          {inv.invoice_number}
                        </Link>
                        <p className="text-[11px] font-normal text-muted-coffee">
                          {formatShortDate(inv.created_at)}
                        </p>
                      </th>
                      <td data-label="Customer" className="px-4 py-3.5 text-muted-coffee">
                        {inv.customer_name ?? "Walk-in guest"}
                      </td>
                      <td data-label="Status" className="px-4 py-3.5">
                        <Badge variant={STATUS_BADGE[inv.status]}>
                          {inv.status.replace("_", " ")}
                        </Badge>
                      </td>
                      <td data-label="Total" className="px-4 py-3.5 font-semibold tabular-nums">
                        {money(inv.total_amount)}
                      </td>
                      <td data-label="Settlement" className="px-4 py-3.5 text-xs tabular-nums">
                        <span className="text-[#435036] font-medium">
                          {money(inv.amount_paid)} paid
                        </span>
                        {inv.amount_refunded > 0 ? (
                          <span className="block text-danger">
                            {money(inv.amount_refunded)} refunded
                          </span>
                        ) : null}
                      </td>
                      <td data-label="Action" className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <Button asChild size="sm" variant="outline">
                            <Link href={`/billing/invoices/${inv.id}`}>
                              Receipt
                            </Link>
                          </Button>
                          {canManage ? (
                            <button
                              type="button"
                              onClick={() => {
                                setDeleteError(null);
                                setDeleteTarget(inv);
                              }}
                              aria-label={`Delete invoice ${inv.invoice_number}`}
                              title="Delete bill"
                              className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-control)] border border-[var(--color-obsidian-espresso)]/12 text-muted-coffee hover:border-[#E7C0B8] hover:bg-danger-soft hover:text-danger transition-colors cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {/* Pipeline Guest Full Details Dialog */}
      <Dialog
        open={Boolean(detailAppt)}
        onOpenChange={(open) => {
          if (!open) setDetailAppt(null);
        }}
      >
        <DialogContent className="w-[min(94vw,28rem)]">
          <DialogHeader>
            <DialogTitle>{detailAppt?.customer_name ?? "Guest details"}</DialogTitle>
            <DialogDescription>
              {detailAppt
                ? `${formatSlotTime(detailAppt.starts_at, timezone)}${detailAppt.employee_name ? ` · ${detailAppt.employee_name}` : ""}`
                : ""}
            </DialogDescription>
          </DialogHeader>
          {detailAppt ? (() => {
            const stageMeta = PIPELINE_STAGES.find(
              (s) => s.key === detailAppt.status,
            );
            const isAdvancing = advancingId === detailAppt.id;
            return (
              <div className="space-y-4">
                <div className="rounded-[var(--radius-inner)] border border-[var(--color-obsidian-espresso)]/10 bg-[var(--color-alabaster)]/60 p-4 space-y-2 text-[13px]">
                  <div className="flex items-center justify-between">
                    <span className="text-muted-coffee">Stage</span>
                    <span className="font-semibold text-[var(--color-obsidian-espresso)]">
                      {stageMeta?.label ?? detailAppt.status}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-coffee">Estimated total</span>
                    <span className="font-bold tabular-nums text-[var(--color-obsidian-espresso)]">
                      {money(detailAppt.booked_total)}
                    </span>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <p className="text-[12px] font-semibold text-muted-coffee">
                    Services
                  </p>
                  <ul className="divide-y divide-[var(--color-obsidian-espresso)]/8 rounded-[var(--radius-inner)] border border-[var(--color-obsidian-espresso)]/10">
                    {detailAppt.services.map((s) => (
                      <li
                        key={`${detailAppt.id}-${s.service_id}`}
                        className="flex items-center justify-between px-3.5 py-2 text-[13px]"
                      >
                        <span className="text-[var(--color-obsidian-espresso)]">
                          {s.service_name}
                        </span>
                        <span className="font-medium tabular-nums text-muted-coffee">
                          {money(s.price)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                {canManage ? (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {stageMeta?.nextStatus && stageMeta.nextLabel ? (
                      <Button
                        type="button"
                        variant="outline"
                        disabled={isAdvancing}
                        onClick={() =>
                          handleAdvanceStage(detailAppt.id, stageMeta.nextStatus!)
                        }
                        className="flex-1"
                      >
                        {isAdvancing ? (
                          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        ) : (
                          <ArrowRight className="h-4 w-4" aria-hidden="true" />
                        )}
                        <span>{stageMeta.nextLabel}</span>
                      </Button>
                    ) : null}
                    <Button
                      type="button"
                      className="flex-1"
                      onClick={() => {
                        const target = detailAppt;
                        setDetailAppt(null);
                        openFromAppointment(target);
                      }}
                    >
                      Bill now
                    </Button>
                  </div>
                ) : null}
              </div>
            );
          })() : null}
        </DialogContent>
      </Dialog>

      {/* Delete Bill Confirmation Dialog */}
      <Dialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open && !deleting) {
            setDeleteTarget(null);
            setDeleteError(null);
          }
        }}
      >
        <DialogContent className="w-[min(94vw,26rem)]">
          <DialogHeader>
            <DialogTitle>Delete bill {deleteTarget?.invoice_number}?</DialogTitle>
            <DialogDescription>
              This permanently removes the invoice, its line items, and any
              linked payments, refunds, or accrued commissions. This cannot be
              undone.
            </DialogDescription>
          </DialogHeader>
          {deleteError ? (
            <p
              role="alert"
              className="rounded-lg border border-[#E7C0B8] bg-danger-soft px-3 py-2 text-xs text-danger"
            >
              {deleteError}
            </p>
          ) : null}
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={deleting}
              onClick={() => setDeleteTarget(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="danger"
              disabled={deleting}
              onClick={handleConfirmDelete}
            >
              {deleting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Deleting…
                </>
              ) : (
                <>
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  Delete bill
                </>
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* POS Dialog */}
      <Dialog open={posOpen} onOpenChange={setPosOpen}>
        <DialogContent className="w-[min(96vw,48rem)]">
          <DialogHeader>
            <DialogTitle>
              {appointmentId ? "Generate invoice from appointment" : "New POS invoice"}
            </DialogTitle>
            <DialogDescription>
              Invoice number will be assigned atomically using prefix{" "}
              <strong>{defaults.invoice_prefix}</strong>.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreateInvoice} className="space-y-4">
            {error ? (
              <p role="alert" className="rounded-lg border border-[#E7C0B8] bg-danger-soft px-3 py-2 text-xs text-danger">
                {error}
              </p>
            ) : null}

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="pos-cust">Customer</Label>
                <Select
                  id="pos-cust"
                  value={customerId}
                  onChange={(e) => setCustomerId(e.target.value)}
                >
                  <option value="">Walk-in guest</option>
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.full_name} ({c.phone})
                    </option>
                  ))}
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label htmlFor="pos-disc">Discount ({currencyCode})</Label>
                  <Input
                    id="pos-disc"
                    type="number"
                    min="0"
                    step="0.01"
                    value={discountAmount}
                    onChange={(e) => setDiscountAmount(Number(e.target.value))}
                  />
                </div>
                <div>
                  <Label htmlFor="pos-tax">{defaults.tax_label} (%)</Label>
                  <Input
                    id="pos-tax"
                    type="number"
                    min="0"
                    max="100"
                    step="0.5"
                    value={taxRate}
                    onChange={(e) => setTaxRate(Number(e.target.value))}
                  />
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="mb-0">Billable items</Label>
                <div className="flex gap-1.5">
                  <Button type="button" size="sm" variant="outline" onClick={() => addLine("service")}>
                    + Service
                  </Button>
                  <Button type="button" size="sm" variant="outline" onClick={() => addLine("product")}>
                    + Product
                  </Button>
                </div>
              </div>

              {lines.length === 0 ? (
                <p className="rounded-lg border border-dashed border-border p-3 text-xs text-muted-coffee">
                  Add a service or retail product line item.
                </p>
              ) : (
                <div className="space-y-2">
                  {lines.map((line) => (
                    <div
                      key={line.key}
                      className="grid gap-2 rounded-xl border border-border bg-ivory/40 p-2.5 sm:grid-cols-[1.5fr_1fr_64px_92px_36px]"
                    >
                      {line.item_type === "service" ? (
                        <Select
                          value={line.reference_id ?? ""}
                          onChange={(e) => {
                            const picked = services.find((s) => s.id === e.target.value);
                            if (picked) {
                              updateLine(line.key, {
                                reference_id: picked.id,
                                description: picked.name,
                                unit_price: picked.price,
                              });
                            }
                          }}
                          className="min-h-[36px] text-xs"
                        >
                          <option value="">Custom service</option>
                          {services.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name}
                            </option>
                          ))}
                        </Select>
                      ) : (
                        <Input
                          placeholder="Product name"
                          value={line.description}
                          onChange={(e) =>
                            updateLine(line.key, { description: e.target.value })
                          }
                          className="min-h-[36px] text-xs"
                          required
                        />
                      )}

                      <Select
                        aria-label="Assigned stylist"
                        value={line.employee_id}
                        onChange={(e) =>
                          updateLine(line.key, { employee_id: e.target.value })
                        }
                        className="min-h-[36px] text-xs"
                      >
                        <option value="">No stylist</option>
                        {employees.map((e) => (
                          <option key={e.id} value={e.id}>
                            {e.full_name}
                          </option>
                        ))}
                      </Select>

                      <Input
                        type="number"
                        min="1"
                        step="1"
                        aria-label="Quantity"
                        value={line.quantity}
                        onChange={(e) =>
                          updateLine(line.key, {
                            quantity: Math.max(1, Number(e.target.value)),
                          })
                        }
                        className="min-h-[36px] text-xs px-2"
                      />
                      <Input
                        type="number"
                        min="0"
                        step="0.01"
                        aria-label="Unit price"
                        value={line.unit_price}
                        onChange={(e) =>
                          updateLine(line.key, {
                            unit_price: Math.max(0, Number(e.target.value)),
                          })
                        }
                        className="min-h-[36px] text-xs px-2"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setLines((prev) => prev.filter((l) => l.key !== line.key))
                        }
                        aria-label="Remove line"
                        className="flex h-9 w-9 items-center justify-center rounded-lg text-muted-coffee hover:bg-danger-soft hover:text-danger cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <Label htmlFor="pos-notes">Invoice notes</Label>
              <Textarea
                id="pos-notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Optional note printed on invoice."
              />
            </div>

            <div className="rounded-xl border border-border bg-soft-oat/50 p-4 space-y-1 text-xs">
              <div className="flex justify-between">
                <span className="text-muted-coffee">Subtotal</span>
                <span className="tabular-nums font-medium">{money(totals.subtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-coffee">Discount</span>
                <span className="tabular-nums">− {money(totals.discount)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-coffee">
                  {defaults.tax_label} ({taxRate}%)
                </span>
                <span className="tabular-nums">{money(totals.taxAmount)}</span>
              </div>
              <div className="flex justify-between border-t border-border pt-2 text-sm font-semibold text-deep-espresso">
                <span>Grand Total</span>
                <span className="tabular-nums">{money(totals.totalAmount)}</span>
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-border pt-3">
              <Button type="button" variant="outline" onClick={() => setPosOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting || lines.length === 0}>
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Generating…
                  </>
                ) : (
                  "Generate Invoice"
                )}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
