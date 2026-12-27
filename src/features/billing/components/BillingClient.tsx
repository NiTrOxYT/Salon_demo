"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, Plus, Receipt, Trash2 } from "lucide-react";
import { createInvoiceAction } from "../actions/billing.actions";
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
  canManage: boolean;
}

export function BillingClient({
  invoices,
  billableAppointments,
  customers,
  employees,
  services,
  defaults,
  currencyCode,
  canManage,
}: BillingClientProps) {
  const router = useRouter();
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
  const [error, setError] = useState<string | null>(null);

  const money = (v: number) => formatCurrency(v, currencyCode);
  const totals = calculateInvoiceTotals(lines, discountAmount, taxRate);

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

  return (
    <div className="space-y-6">
      {/* Unbilled Completed/Active Appointments */}
      {canManage && billableAppointments.length > 0 ? (
        <Card className="p-4 border-[#E4C9B6] bg-[#FAF4EE]">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-[0.08em] text-caramel">
              Ready to Bill ({billableAppointments.length})
            </h2>
          </div>
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {billableAppointments.map((appt) => (
              <div
                key={appt.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-border bg-warm-white p-3"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-deep-espresso">
                    {appt.customer_name}
                  </p>
                  <p className="truncate text-[11px] text-muted-coffee">
                    {appt.services.length} service(s) · {money(appt.booked_total)}
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => openFromAppointment(appt)}
                >
                  Bill Now
                </Button>
              </div>
            ))}
          </div>
        </Card>
      ) : null}

      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-muted-coffee">
          {invoices.length} invoice(s) recorded. Paid invoices and succeeded
          payments are immutable; corrections use refund records.
        </p>
        {canManage ? (
          <Button type="button" onClick={openBlankPos}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            New Walk-In Invoice
          </Button>
        ) : null}
      </div>

      {/* Invoices Table */}
      <Card className="overflow-hidden">
        {invoices.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={Receipt}
              title="No invoices generated yet"
              description="Generate a walk-in invoice or bill any completed appointment to record split/partial payments and print GST receipts."
              action={
                canManage ? (
                  <Button type="button" onClick={openBlankPos}>
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    Create First Invoice
                  </Button>
                ) : null
              }
            />
          </div>
        ) : (
          <div
            tabIndex={0}
            role="region"
            aria-label="Invoices table"
            className="responsive-table-wrapper"
          >
            <table className="responsive-table text-sm">
              <thead className="bg-soft-oat/60 text-left text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-coffee">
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
                    Paid / Balance
                  </th>
                  <th scope="col" className="px-5 py-3 border-b border-border text-right">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {invoices.map((inv) => {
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
                      <td data-label="Paid / Balance" className="px-4 py-3.5 text-xs tabular-nums">
                        <span className="text-[#435036] font-medium">
                          {money(inv.amount_paid)} paid
                        </span>
                        {balance > 0 ? (
                          <span className="block text-warning">
                            {money(balance)} due
                          </span>
                        ) : null}
                        {inv.amount_refunded > 0 ? (
                          <span className="block text-danger">
                            {money(inv.amount_refunded)} refunded
                          </span>
                        ) : null}
                      </td>
                      <td data-label="Action" className="px-5 py-3.5 text-right">
                        <Button asChild size="sm" variant="outline">
                          <Link href={`/billing/invoices/${inv.id}`}>
                            Open / Pay
                          </Link>
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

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
