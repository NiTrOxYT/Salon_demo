"use client";

import { useActionState, useState } from "react";
import { Loader2, Plus, Wallet } from "lucide-react";
import {
  createExpenseAction,
  type ExpenseCategory,
  type ExpenseRecord,
} from "../actions/expense.actions";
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
import type { ActionResult } from "@/types/common.types";

const initialResult: ActionResult = { success: false };

interface ExpensesClientProps {
  expenses: ExpenseRecord[];
  categories: ExpenseCategory[];
  totalThisMonth: number;
  todayDate: string;
  currencyCode: string;
  canManage: boolean;
}

export function ExpensesClient({
  expenses,
  categories,
  totalThisMonth,
  todayDate,
  currencyCode,
  canManage,
}: ExpensesClientProps) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const money = (v: number) => formatCurrency(v, currencyCode);

  const [state, formAction, isPending] = useActionState(
    async (prev: ActionResult, fd: FormData) => {
      const res = await createExpenseAction(prev, fd);
      if (res.success) setDialogOpen(false);
      return res;
    },
    initialResult,
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Card className="px-5 py-3.5">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-coffee">
            This Month&apos;s Expenses
          </p>
          <p className="font-serif text-2xl font-semibold tabular-nums text-deep-espresso">
            {money(totalThisMonth)}
          </p>
        </Card>

        {canManage ? (
          <Button type="button" onClick={() => setDialogOpen(true)}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Record Expense
          </Button>
        ) : null}
      </div>

      <Card className="overflow-hidden">
        {expenses.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={Wallet}
              title="No expenses recorded yet"
              description="Log rent, electricity, salaries, product purchases, and upkeep so operating profit stays accurate."
              action={
                canManage ? (
                  <Button type="button" onClick={() => setDialogOpen(true)}>
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    Record First Expense
                  </Button>
                ) : null
              }
            />
          </div>
        ) : (
          <div tabIndex={0} role="region" aria-label="Expenses table" className="responsive-table-wrapper">
            <table className="responsive-table text-sm">
              <thead className="bg-soft-oat/60 text-left text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-coffee">
                <tr>
                  <th className="px-5 py-3 border-b border-border">Expense</th>
                  <th className="px-4 py-3 border-b border-border">Category</th>
                  <th className="px-4 py-3 border-b border-border">Method</th>
                  <th className="px-4 py-3 border-b border-border">Date</th>
                  <th className="px-5 py-3 border-b border-border text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {expenses.map((e) => (
                  <tr key={e.id}>
                    <th scope="row" className="px-5 py-3 text-left">
                      <p className="font-semibold text-deep-espresso">{e.title}</p>
                      <p className="text-[11px] font-normal text-muted-coffee">
                        {[e.vendor_name, e.reference_number].filter(Boolean).join(" · ") || "—"}
                      </p>
                    </th>
                    <td data-label="Category" className="px-4 py-3">
                      <Badge variant="caramel">{e.category_name ?? "Other"}</Badge>
                    </td>
                    <td data-label="Method" className="px-4 py-3 text-xs uppercase text-muted-coffee">
                      {e.payment_method.replace("_", " ")}
                    </td>
                    <td data-label="Date" className="px-4 py-3 text-xs text-muted-coffee">
                      {formatShortDate(e.incurred_on)}
                    </td>
                    <td data-label="Amount" className="px-5 py-3 text-right font-semibold tabular-nums">
                      {money(e.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="w-[min(94vw,30rem)]">
          <DialogHeader>
            <DialogTitle>Record expense</DialogTitle>
            <DialogDescription>
              Deducted from operating profit on Dashboard and Financial Reports.
            </DialogDescription>
          </DialogHeader>
          <form action={formAction} className="space-y-4">
            {state.error ? <p role="alert" className="text-xs text-danger">{state.error}</p> : null}
            <div>
              <Label htmlFor="ex-title">Title *</Label>
              <Input id="ex-title" name="title" placeholder="e.g. Monthly studio rent" required />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="ex-cat">Category</Label>
                <Select id="ex-cat" name="category_id">
                  <option value="">Other</option>
                  {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </Select>
              </div>
              <div>
                <Label htmlFor="ex-amount">Amount ({currencyCode}) *</Label>
                <Input id="ex-amount" name="amount" type="number" step="0.01" min="0.01" required />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="ex-date">Date *</Label>
                <Input id="ex-date" name="incurred_on" type="date" defaultValue={todayDate} required />
              </div>
              <div>
                <Label htmlFor="ex-method">Method</Label>
                <Select id="ex-method" name="payment_method" defaultValue="bank_transfer">
                  <option value="bank_transfer">Bank Transfer</option>
                  <option value="upi">UPI</option>
                  <option value="cash">Cash</option>
                  <option value="card">Card</option>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="ex-vendor">Vendor</Label>
                <Input id="ex-vendor" name="vendor_name" />
              </div>
              <div>
                <Label htmlFor="ex-ref">Reference #</Label>
                <Input id="ex-ref" name="reference_number" />
              </div>
            </div>
            <div>
              <Label htmlFor="ex-notes">Notes</Label>
              <Textarea id="ex-notes" name="notes" rows={2} />
            </div>
            <div className="flex justify-end gap-2 border-t border-border pt-3">
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={isPending}>
                {isPending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
                Save Expense
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
