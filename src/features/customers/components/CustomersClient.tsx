"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { Loader2, Pencil, Plus, Search, Users } from "lucide-react";
import { saveCustomerAction } from "../actions/customer.actions";
import type {
  CustomerDirectoryItem,
  CustomerSegment,
} from "../types/customer.types";
import type { BookableEmployee } from "@/features/appointments/types/appointment.types";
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

const SEGMENT_META: Record<
  CustomerSegment,
  { label: string; variant: "neutral" | "caramel" | "sage" | "warning" }
> = {
  frequent: { label: "Frequent", variant: "sage" },
  new: { label: "New", variant: "caramel" },
  inactive: { label: "Inactive", variant: "warning" },
  regular: { label: "Regular", variant: "neutral" },
};

const initialResult: ActionResult<{ id: string }> = { success: false };

interface CustomersClientProps {
  customers: CustomerDirectoryItem[];
  employees: BookableEmployee[];
  currencyCode: string;
  canManage: boolean;
}

export function CustomersClient({
  customers,
  employees,
  currencyCode,
  canManage,
}: CustomersClientProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [segmentFilter, setSegmentFilter] = useState("all");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<CustomerDirectoryItem | null>(null);

  const [state, formAction, isSaving] = useActionState(
    async (prev: ActionResult<{ id: string }>, fd: FormData) => {
      const res = await saveCustomerAction(prev, fd);
      if (res.success) {
        setDialogOpen(false);
        setEditing(null);
      }
      return res;
    },
    initialResult,
  );

  const filtered = customers.filter((c) => {
    const matchesSegment =
      segmentFilter === "all" || c.segment === segmentFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchesQuery =
      q.length === 0 ||
      c.full_name.toLowerCase().includes(q) ||
      c.phone.toLowerCase().includes(q) ||
      (c.email?.toLowerCase().includes(q) ?? false) ||
      c.tags.some((t) => t.toLowerCase().includes(q));
    return matchesSegment && matchesQuery;
  });

  function openCreate() {
    setEditing(null);
    setDialogOpen(true);
  }

  function openEdit(customer: CustomerDirectoryItem) {
    setEditing(customer);
    setDialogOpen(true);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <search className="flex flex-1 flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-coffee"
              aria-hidden="true"
            />
            <Input
              type="search"
              aria-label="Search customers"
              placeholder="Search name, phone, email, or tag…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 min-h-[40px]"
            />
          </div>
          <Select
            aria-label="Filter by segment"
            value={segmentFilter}
            onChange={(e) => setSegmentFilter(e.target.value)}
            className="w-40 min-h-[40px]"
          >
            <option value="all">All segments</option>
            <option value="frequent">Frequent (3+)</option>
            <option value="new">New guests</option>
            <option value="regular">Regular</option>
            <option value="inactive">Inactive (60d+)</option>
          </Select>
        </search>

        {canManage ? (
          <Button type="button" onClick={openCreate}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add Customer
          </Button>
        ) : null}
      </div>

      <Card className="overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={Users}
              title={
                customers.length === 0
                  ? "No customers added yet"
                  : "No matching customers"
              }
              description={
                customers.length === 0
                  ? "Create your first guest profile to track visit history, preferences, and consultation notes."
                  : "Try adjusting your search or segment filter."
              }
              action={
                canManage && customers.length === 0 ? (
                  <Button type="button" onClick={openCreate}>
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    Add First Customer
                  </Button>
                ) : null
              }
            />
          </div>
        ) : (
          <div
            tabIndex={0}
            role="region"
            aria-label="Customer directory table"
            className="responsive-table-wrapper"
          >
            <table className="responsive-table text-sm">
              <thead className="bg-soft-oat/60 text-left text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-coffee">
                <tr>
                  <th scope="col" className="px-5 py-3 border-b border-border">
                    Customer
                  </th>
                  <th scope="col" className="px-4 py-3 border-b border-border">
                    Segment
                  </th>
                  <th scope="col" className="px-4 py-3 border-b border-border">
                    Visits
                  </th>
                  <th scope="col" className="px-4 py-3 border-b border-border">
                    Total Spend
                  </th>
                  <th scope="col" className="px-4 py-3 border-b border-border">
                    Last Visit
                  </th>
                  <th scope="col" className="px-5 py-3 border-b border-border text-right">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {filtered.map((customer) => {
                  const seg = SEGMENT_META[customer.segment];
                  return (
                    <tr key={customer.id} className="hover:bg-ivory/60 transition-colors">
                      <th scope="row" className="px-5 py-3.5 text-left font-medium">
                        <Link
                          href={`/customers/${customer.id}`}
                          className="font-semibold text-deep-espresso hover:text-caramel transition-colors"
                        >
                          {customer.full_name}
                        </Link>
                        <p className="text-xs font-normal text-muted-coffee">
                          {customer.phone}
                          {customer.preferred_employee_name
                            ? ` · Prefers ${customer.preferred_employee_name}`
                            : ""}
                        </p>
                        {customer.tags.length > 0 ? (
                          <div className="mt-1 flex flex-wrap gap-1">
                            {customer.tags.map((tag) => (
                              <Badge key={tag} variant="neutral">
                                {tag}
                              </Badge>
                            ))}
                          </div>
                        ) : null}
                      </th>
                      <td data-label="Segment" className="px-4 py-3.5">
                        <Badge variant={seg.variant}>{seg.label}</Badge>
                      </td>
                      <td data-label="Visits" className="px-4 py-3.5 tabular-nums text-muted-coffee">
                        {customer.visit_count}
                      </td>
                      <td data-label="Total Spend" className="px-4 py-3.5 font-semibold tabular-nums text-deep-espresso">
                        {formatCurrency(customer.total_spent, currencyCode)}
                      </td>
                      <td data-label="Last Visit" className="px-4 py-3.5 text-muted-coffee">
                        {customer.last_visit_at
                          ? formatShortDate(customer.last_visit_at)
                          : "—"}
                      </td>
                      <td data-label="Actions" className="px-5 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <Button asChild variant="outline" size="sm">
                            <Link href={`/customers/${customer.id}`}>Profile</Link>
                          </Button>
                          {canManage ? (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => openEdit(customer)}
                            >
                              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                              Edit
                            </Button>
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

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editing ? "Edit customer" : "Add customer"}
            </DialogTitle>
            <DialogDescription>
              Keep guest preferences and consent clearly recorded.
            </DialogDescription>
          </DialogHeader>
          <form key={editing?.id ?? "new"} action={formAction} className="space-y-4">
            {editing ? <input type="hidden" name="id" value={editing.id} /> : null}
            {state.error ? (
              <p role="alert" className="rounded-lg border border-[#E7C0B8] bg-danger-soft px-3 py-2 text-xs text-danger">
                {state.error}
              </p>
            ) : null}
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="cust-name">Full name *</Label>
                <Input id="cust-name" name="full_name" defaultValue={editing?.full_name ?? ""} required />
              </div>
              <div>
                <Label htmlFor="cust-phone">Phone *</Label>
                <Input id="cust-phone" name="phone" type="tel" defaultValue={editing?.phone ?? ""} required />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="cust-email">Email</Label>
                <Input id="cust-email" name="email" type="email" defaultValue={editing?.email ?? ""} />
              </div>
              <div>
                <Label htmlFor="cust-bday">Birthday</Label>
                <Input id="cust-bday" name="birthday" type="date" defaultValue={editing?.birthday ?? ""} />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="cust-stylist">Preferred stylist</Label>
                <Select
                  id="cust-stylist"
                  name="preferred_employee_id"
                  defaultValue={editing?.preferred_employee_id ?? ""}
                >
                  <option value="">No preference</option>
                  {employees.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.full_name}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <Label htmlFor="cust-tags">Tags (comma-separated)</Label>
                <Input
                  id="cust-tags"
                  name="tags"
                  placeholder="VIP, Bridal, Keratin"
                  defaultValue={editing?.tags.join(", ") ?? ""}
                />
              </div>
            </div>
            <div>
              <Label htmlFor="cust-address">Address</Label>
              <Input id="cust-address" name="address" defaultValue={editing?.address ?? ""} />
            </div>
            <div>
              <Label htmlFor="cust-prefs">Preferences / notes</Label>
              <Textarea
                id="cust-prefs"
                name="preferences"
                rows={2}
                defaultValue={editing?.preferences ?? ""}
                placeholder="Drink preference, scalp sensitivities, preferred appointment times."
              />
            </div>
            <div className="flex flex-wrap gap-5 pt-1">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-deep-espresso cursor-pointer">
                <input
                  type="checkbox"
                  name="marketing_consent"
                  defaultChecked={editing?.marketing_consent ?? false}
                  className="h-4 w-4 accent-caramel"
                />
                Marketing consent
              </label>
              <label className="inline-flex items-center gap-2 text-xs font-medium text-deep-espresso cursor-pointer">
                <input
                  type="checkbox"
                  name="photo_consent"
                  defaultChecked={editing?.photo_consent ?? false}
                  className="h-4 w-4 accent-caramel"
                />
                Before/after photo consent
              </label>
            </div>
            <div className="flex justify-end gap-2 border-t border-border pt-3">
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={isSaving}>
                {isSaving ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Saving…
                  </>
                ) : editing ? (
                  "Save Changes"
                ) : (
                  "Create Customer"
                )}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
