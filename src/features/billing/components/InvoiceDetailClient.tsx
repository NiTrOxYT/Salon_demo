"use client";

import { useActionState, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Printer, Receipt, RotateCcw, Trash2 } from "lucide-react";
import {
  deleteInvoiceAction,
  recordPaymentAction,
  recordRefundAction,
} from "../actions/billing.actions";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { InvoiceDetail } from "../types/billing.types";
import { formatCurrency } from "@/lib/formatting/currency";
import { formatShortDate, formatShortTime } from "@/lib/formatting/dates";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/input";
import type { ActionResult } from "@/types/common.types";

const initialResult: ActionResult = { success: false };

interface InvoiceDetailClientProps {
  invoice: InvoiceDetail;
  canManage: boolean;
  canRefund: boolean;
}

export function InvoiceDetailClient({
  invoice,
  canManage,
  canRefund,
}: InvoiceDetailClientProps) {
  const router = useRouter();
  const [printFormat, setPrintFormat] = useState<"a4" | "thermal">("a4");
  const [payKey, setPayKey] = useState(() => crypto.randomUUID());
  const [refKey, setRefKey] = useState(() => crypto.randomUUID());
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  async function handleDeleteInvoice() {
    setDeleteError(null);
    setDeleting(true);
    try {
      const res = await deleteInvoiceAction(invoice.id);
      if (!res.success) {
        setDeleteError(res.error ?? "Could not delete invoice.");
        return;
      }
      setDeleteOpen(false);
      router.push("/billing");
      router.refresh();
    } finally {
      setDeleting(false);
    }
  }

  const balance = Math.max(
    0,
    Math.round((invoice.total_amount - invoice.amount_paid) * 100) / 100,
  );
  const refundable = Math.max(
    0,
    Math.round((invoice.amount_paid - invoice.amount_refunded) * 100) / 100,
  );

  const money = (v: number) => formatCurrency(v, invoice.salon.currency_code);

  const [payState, payAction, isPaying] = useActionState(
    async (prev: ActionResult, fd: FormData) => {
      const res = await recordPaymentAction(prev, fd);
      if (res.success) setPayKey(crypto.randomUUID());
      return res;
    },
    initialResult,
  );

  const [refState, refAction, isRefunding] = useActionState(
    async (prev: ActionResult, fd: FormData) => {
      const res = await recordRefundAction(prev, fd);
      if (res.success) setRefKey(crypto.randomUUID());
      return res;
    },
    initialResult,
  );

  function triggerPrint(mode: "a4" | "thermal") {
    setPrintFormat(mode);
    setTimeout(() => window.print(), 60);
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
      {/* Printable Invoice / Thermal Receipt */}
      <Card
        className={`p-6 sm:p-8 print:border-0 print:shadow-none ${
          printFormat === "thermal" ? "print:max-w-[80mm] print:p-2 print:text-xs" : ""
        }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-5">
          <div>
            <h2 className="font-serif text-2xl font-semibold text-deep-espresso">
              {invoice.salon.name}
            </h2>
            {invoice.salon.legal_name ? (
              <p className="text-xs text-muted-coffee">{invoice.salon.legal_name}</p>
            ) : null}
            {invoice.salon.address ? (
              <p className="text-xs text-muted-coffee">{invoice.salon.address}</p>
            ) : null}
            <p className="text-xs text-muted-coffee">
              {[invoice.salon.phone, invoice.salon.email].filter(Boolean).join(" · ")}
            </p>
            {invoice.salon.gstin ? (
              <p className="mt-1 text-[11px] font-medium text-deep-espresso">
                GSTIN: {invoice.salon.gstin}
              </p>
            ) : null}
          </div>
          <div className="text-left sm:text-right">
            <Badge
              variant={
                invoice.status === "paid"
                  ? "sage"
                  : invoice.status === "refunded"
                    ? "danger"
                    : "caramel"
              }
            >
              {invoice.status.replace("_", " ")}
            </Badge>
            <p className="mt-2 font-mono text-sm font-semibold text-deep-espresso">
              {invoice.invoice_number}
            </p>
            <p className="text-xs text-muted-coffee">
              {formatShortDate(invoice.created_at)}
            </p>
          </div>
        </div>

        <div className="py-4 border-b border-border text-xs">
          <p className="font-semibold uppercase tracking-wider text-muted-coffee">
            Billed To
          </p>
          <p className="mt-1 text-sm font-semibold text-deep-espresso">
            {invoice.customer_name ?? "Walk-in guest"}
          </p>
          {invoice.customer_phone ? (
            <p className="text-muted-coffee">{invoice.customer_phone}</p>
          ) : null}
        </div>

        <table className="w-full text-xs mt-4">
          <thead>
            <tr className="border-b border-border text-left uppercase tracking-wider text-muted-coffee">
              <th className="pb-2">Item</th>
              <th className="pb-2 text-right">Qty</th>
              <th className="pb-2 text-right">Rate</th>
              <th className="pb-2 text-right">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {invoice.items.map((item) => (
              <tr key={item.id}>
                <td className="py-2.5 pr-2">
                  <p className="font-medium text-deep-espresso">{item.description}</p>
                  <p className="text-[11px] text-muted-coffee">
                    {item.item_type}
                    {item.employee_name ? ` · ${item.employee_name}` : ""}
                  </p>
                </td>
                <td className="py-2.5 text-right tabular-nums">{item.quantity}</td>
                <td className="py-2.5 text-right tabular-nums">
                  {money(item.unit_price)}
                </td>
                <td className="py-2.5 text-right font-semibold tabular-nums">
                  {money(item.line_total)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="mt-5 ml-auto max-w-xs space-y-1.5 text-xs border-t border-border pt-3">
          <div className="flex justify-between">
            <span className="text-muted-coffee">Subtotal</span>
            <span className="tabular-nums">{money(invoice.subtotal_amount)}</span>
          </div>
          {invoice.discount_amount > 0 ? (
            <div className="flex justify-between">
              <span className="text-muted-coffee">Discount</span>
              <span className="tabular-nums">− {money(invoice.discount_amount)}</span>
            </div>
          ) : null}
          <div className="flex justify-between">
            <span className="text-muted-coffee">
              {invoice.salon.tax_label} ({invoice.tax_rate}%)
            </span>
            <span className="tabular-nums">{money(invoice.tax_amount)}</span>
          </div>
          <div className="flex justify-between border-t border-border pt-2 text-sm font-semibold text-deep-espresso">
            <span>Total</span>
            <span className="tabular-nums">{money(invoice.total_amount)}</span>
          </div>
          <div className="flex justify-between text-[#435036]">
            <span>Paid</span>
            <span className="tabular-nums">{money(invoice.amount_paid)}</span>
          </div>
          {invoice.amount_refunded > 0 ? (
            <div className="flex justify-between text-danger">
              <span>Refunded</span>
              <span className="tabular-nums">{money(invoice.amount_refunded)}</span>
            </div>
          ) : null}
          {balance > 0 ? (
            <div className="flex justify-between font-semibold text-warning">
              <span>Balance Due</span>
              <span className="tabular-nums">{money(balance)}</span>
            </div>
          ) : null}
        </div>

        <p className="mt-6 border-t border-dashed border-border pt-4 text-center text-[11px] text-muted-coffee">
          {invoice.salon.footer_note}
        </p>

        <div className="mt-5 flex flex-wrap gap-2 print:hidden">
          <Button type="button" variant="outline" size="sm" onClick={() => triggerPrint("a4")}>
            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            Print A4 Invoice
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={() => triggerPrint("thermal")}>
            <Receipt className="h-3.5 w-3.5" aria-hidden="true" />
            Print 80mm Receipt
          </Button>
          {canManage ? (
            <Button
              type="button"
              variant="danger"
              size="sm"
              className="sm:ml-auto"
              onClick={() => {
                setDeleteError(null);
                setDeleteOpen(true);
              }}
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Delete bill
            </Button>
          ) : null}
        </div>
      </Card>

      {/* Right Column: Record Payment, Refund, History */}
      <div className="space-y-4 print:hidden">
        {canManage && balance > 0 && invoice.status !== "void" && invoice.status !== "refunded" ? (
          <Card>
            <CardHeader>
              <CardTitle>Record Payment</CardTitle>
              <CardDescription>
                Supports split and partial payments. Balance due:{" "}
                <strong className="text-deep-espresso">{money(balance)}</strong>.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form action={payAction} className="space-y-3">
                <input type="hidden" name="invoice_id" value={invoice.id} />
                <input type="hidden" name="idempotency_key" value={payKey} />
                {payState.error ? (
                  <p role="alert" className="text-xs text-danger">
                    {payState.error}
                  </p>
                ) : null}
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <Label htmlFor="pay-method">Method</Label>
                    <Select id="pay-method" name="method" defaultValue="upi">
                      <option value="upi">UPI</option>
                      <option value="cash">Cash</option>
                      <option value="card">Card</option>
                      <option value="bank_transfer">Bank Transfer</option>
                      <option value="wallet">Wallet</option>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="pay-amount">Amount</Label>
                    <Input
                      id="pay-amount"
                      name="amount"
                      type="number"
                      step="0.01"
                      min="0.01"
                      max={balance}
                      defaultValue={balance}
                      required
                    />
                  </div>
                </div>
                <div>
                  <Label htmlFor="pay-ref">Reference / UTR (optional)</Label>
                  <Input id="pay-ref" name="provider_reference" placeholder="UPI txn id / receipt ref" />
                </div>
                <Button type="submit" className="w-full" disabled={isPaying}>
                  {isPaying ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : null}
                  Record Payment
                </Button>
              </form>
            </CardContent>
          </Card>
        ) : null}

        <Card>
          <CardHeader>
            <CardTitle>Payment History</CardTitle>
            <CardDescription>Immutable transaction ledger</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {invoice.payments.length === 0 ? (
              <p className="text-xs text-muted-coffee">No payments recorded yet.</p>
            ) : (
              invoice.payments.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between rounded-lg border border-border bg-ivory/40 px-3 py-2 text-xs"
                >
                  <div>
                    <p className="font-semibold uppercase text-deep-espresso">
                      {p.method}
                    </p>
                    <p className="text-[11px] text-muted-coffee">
                      {formatShortDate(p.paid_at)} · {formatShortTime(p.paid_at)}
                      {p.provider_reference ? ` · ${p.provider_reference}` : ""}
                    </p>
                  </div>
                  <span className="font-semibold tabular-nums text-[#435036]">
                    {money(p.amount)}
                  </span>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {canRefund && refundable > 0 ? (
          <Card>
            <CardHeader>
              <CardTitle>Record Refund</CardTitle>
              <CardDescription>
                Max refundable: <strong>{money(refundable)}</strong>. Creates a
                separate refund record.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form action={refAction} className="space-y-3">
                <input type="hidden" name="invoice_id" value={invoice.id} />
                <input type="hidden" name="idempotency_key" value={refKey} />
                {refState.error ? (
                  <p role="alert" className="text-xs text-danger">
                    {refState.error}
                  </p>
                ) : null}
                <div>
                  <Label htmlFor="ref-amount">Refund amount</Label>
                  <Input
                    id="ref-amount"
                    name="amount"
                    type="number"
                    step="0.01"
                    min="0.01"
                    max={refundable}
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="ref-reason">Reason *</Label>
                  <Input id="ref-reason" name="reason" placeholder="Service cancellation / overcharge" required />
                </div>
                <Button type="submit" variant="danger" size="sm" className="w-full" disabled={isRefunding}>
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  Issue Refund Record
                </Button>
              </form>
            </CardContent>
          </Card>
        ) : null}

        {invoice.refunds.length > 0 ? (
          <Card>
            <CardHeader>
              <CardTitle>Refund History</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {invoice.refunds.map((r) => (
                <div
                  key={r.id}
                  className="flex items-center justify-between rounded-lg border border-[#E7C0B8] bg-danger-soft/60 px-3 py-2 text-xs"
                >
                  <div>
                    <p className="font-medium text-danger">{r.reason}</p>
                    <p className="text-[11px] text-muted-coffee">
                      {formatShortDate(r.refunded_at)}
                    </p>
                  </div>
                  <span className="font-semibold tabular-nums text-danger">
                    − {money(r.amount)}
                  </span>
                </div>
              ))}
            </CardContent>
          </Card>
        ) : null}
      </div>

      <Dialog
        open={deleteOpen}
        onOpenChange={(open) => {
          if (!open && !deleting) {
            setDeleteOpen(false);
            setDeleteError(null);
          }
        }}
      >
        <DialogContent className="w-[min(94vw,26rem)]">
          <DialogHeader>
            <DialogTitle>Delete bill {invoice.invoice_number}?</DialogTitle>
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
              onClick={() => setDeleteOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="danger"
              disabled={deleting}
              onClick={handleDeleteInvoice}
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
    </div>
  );
}
