"use client";

import { useActionState, useState } from "react";
import { AlertTriangle, ArrowLeftRight, Loader2, Package, Plus, Truck } from "lucide-react";
import {
  createProductCategoryAction,
  createSupplierAction,
  recordStockMovementAction,
  saveProductAction,
} from "../actions/inventory.actions";
import { computeInventoryValuation } from "../services/inventory-math";
import type {
  ProductCategory,
  ProductRecord,
  StockMovementRecord,
  SupplierRecord,
} from "../types/inventory.types";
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
import { Input, Label, Select } from "@/components/ui/input";
import { EmptyState } from "@/components/shared/EmptyState";
import type { ActionResult } from "@/types/common.types";

const initialResult: ActionResult = { success: false };

interface InventoryClientProps {
  products: ProductRecord[];
  categories: ProductCategory[];
  suppliers: SupplierRecord[];
  movements: StockMovementRecord[];
  currencyCode: string;
  canManage: boolean;
}

export function InventoryClient({
  products,
  categories,
  suppliers,
  movements,
  currencyCode,
  canManage,
}: InventoryClientProps) {
  const [tab, setTab] = useState<"products" | "movements" | "suppliers">("products");
  const [productDialog, setProductDialog] = useState(false);
  const [editing, setEditing] = useState<ProductRecord | null>(null);
  const [movementDialog, setMovementDialog] = useState(false);
  const [movementProductId, setMovementProductId] = useState("");
  const [supplierDialog, setSupplierDialog] = useState(false);
  const [categoryDialog, setCategoryDialog] = useState(false);

  const money = (v: number) => formatCurrency(v, currencyCode);
  const valuation = computeInventoryValuation(products);

  const [prodState, prodAction, isSavingProd] = useActionState(
    async (prev: ActionResult, fd: FormData) => {
      const res = await saveProductAction(prev, fd);
      if (res.success) {
        setProductDialog(false);
        setEditing(null);
      }
      return res;
    },
    initialResult,
  );
  const [movState, movAction, isSavingMov] = useActionState(
    async (prev: ActionResult, fd: FormData) => {
      const res = await recordStockMovementAction(prev, fd);
      if (res.success) setMovementDialog(false);
      return res;
    },
    initialResult,
  );
  const [supState, supAction, isSavingSup] = useActionState(
    async (prev: ActionResult, fd: FormData) => {
      const res = await createSupplierAction(prev, fd);
      if (res.success) setSupplierDialog(false);
      return res;
    },
    initialResult,
  );
  const [catState, catAction, isSavingCat] = useActionState(
    async (prev: ActionResult, fd: FormData) => {
      const res = await createProductCategoryAction(prev, fd);
      if (res.success) setCategoryDialog(false);
      return res;
    },
    initialResult,
  );

  return (
    <div className="space-y-5">
      {/* Valuation KPI Row */}
      <div className="grid gap-3 sm:grid-cols-3">
        <Card className="p-4">
          <p className="text-[11px] font-medium uppercase tracking-wider text-muted-coffee">
            Stock Valuation (Cost)
          </p>
          <p className="mt-1 font-serif text-2xl font-semibold tabular-nums text-deep-espresso">
            {money(valuation.costValue)}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-[11px] font-medium uppercase tracking-wider text-muted-coffee">
            Retail Value Potential
          </p>
          <p className="mt-1 font-serif text-2xl font-semibold tabular-nums text-caramel">
            {money(valuation.retailValue)}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-[11px] font-medium uppercase tracking-wider text-muted-coffee">
            Low-Stock Alerts
          </p>
          <p className="mt-1 font-serif text-2xl font-semibold tabular-nums text-deep-espresso">
            {valuation.lowStockCount}
          </p>
        </Card>
      </div>

      {/* Tabs & Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-border bg-soft-oat/60 p-1">
          {(
            [
              ["products", `Products (${products.length})`],
              ["movements", `Stock Ledger (${movements.length})`],
              ["suppliers", `Suppliers (${suppliers.length})`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                tab === key
                  ? "bg-warm-white text-deep-espresso shadow-[var(--shadow-soft)]"
                  : "text-muted-coffee hover:text-deep-espresso"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {canManage ? (
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" variant="outline" onClick={() => setCategoryDialog(true)}>
              + Category
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={() => setSupplierDialog(true)}>
              <Truck className="h-3.5 w-3.5" aria-hidden="true" />
              Add Supplier
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => {
                setEditing(null);
                setProductDialog(true);
              }}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add Product
            </Button>
          </div>
        ) : null}
      </div>

      {tab === "products" ? (
        <Card className="overflow-hidden">
          {products.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={Package}
                title="No inventory products yet"
                description="Add retail products and salon consumables, then adjust quantities exclusively through the stock movement ledger."
              />
            </div>
          ) : (
            <div tabIndex={0} role="region" aria-label="Products table" className="responsive-table-wrapper">
              <table className="responsive-table text-sm">
                <thead className="bg-soft-oat/60 text-left text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-coffee">
                  <tr>
                    <th className="px-5 py-3 border-b border-border">Product</th>
                    <th className="px-4 py-3 border-b border-border">Stock</th>
                    <th className="px-4 py-3 border-b border-border">Cost / Sale</th>
                    <th className="px-4 py-3 border-b border-border">Expiry</th>
                    {canManage ? (
                      <th className="px-5 py-3 border-b border-border text-right">Actions</th>
                    ) : null}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {products.map((p) => {
                    const isLow = p.current_stock <= p.low_stock_threshold;
                    return (
                      <tr key={p.id}>
                        <th scope="row" className="px-5 py-3 text-left">
                          <p className="font-semibold text-deep-espresso">{p.name}</p>
                          <p className="text-[11px] font-normal text-muted-coffee">
                            {[p.sku, p.category_name, p.supplier_name]
                              .filter(Boolean)
                              .join(" · ") || "General"}
                          </p>
                        </th>
                        <td data-label="Stock" className="px-4 py-3 tabular-nums">
                          <span className="inline-flex items-center gap-1.5 font-semibold">
                            {isLow ? (
                              <AlertTriangle className="h-3.5 w-3.5 text-warning" aria-hidden="true" />
                            ) : null}
                            {p.current_stock} {p.unit}
                          </span>
                          {isLow ? (
                            <span className="block text-[10px] text-warning">
                              Reorder at ≤ {p.low_stock_threshold}
                            </span>
                          ) : null}
                        </td>
                        <td data-label="Cost / Sale" className="px-4 py-3 text-xs tabular-nums">
                          <span className="text-muted-coffee">Cost {money(p.cost_price)}</span>
                          <span className="block font-medium text-deep-espresso">
                            Sale {money(p.sale_price)}
                          </span>
                        </td>
                        <td data-label="Expiry" className="px-4 py-3 text-xs text-muted-coffee">
                          {p.expiry_date ? formatShortDate(p.expiry_date) : "—"}
                        </td>
                        {canManage ? (
                          <td data-label="Actions" className="px-5 py-3 text-right whitespace-nowrap">
                            <div className="inline-flex gap-1.5">
                              <Button
                                type="button"
                                size="sm"
                                variant="secondary"
                                onClick={() => {
                                  setMovementProductId(p.id);
                                  setMovementDialog(true);
                                }}
                              >
                                <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
                                Stock Move
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                onClick={() => {
                                  setEditing(p);
                                  setProductDialog(true);
                                }}
                              >
                                Edit
                              </Button>
                            </div>
                          </td>
                        ) : null}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      ) : null}

      {tab === "movements" ? (
        <Card className="overflow-hidden">
          {movements.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={ArrowLeftRight}
                title="No stock movements yet"
                description="Every purchase, retail sale, consumption, expiry, and adjustment is recorded permanently in this ledger."
              />
            </div>
          ) : (
            <div tabIndex={0} role="region" aria-label="Stock movement ledger" className="responsive-table-wrapper">
              <table className="responsive-table text-sm">
                <thead className="bg-soft-oat/60 text-left text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-coffee">
                  <tr>
                    <th className="px-5 py-3 border-b border-border">Product</th>
                    <th className="px-4 py-3 border-b border-border">Type</th>
                    <th className="px-4 py-3 border-b border-border">Delta</th>
                    <th className="px-4 py-3 border-b border-border">Reason</th>
                    <th className="px-5 py-3 border-b border-border text-right">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {movements.map((m) => (
                    <tr key={m.id}>
                      <th scope="row" className="px-5 py-3 text-left font-medium">
                        {m.product_name}
                      </th>
                      <td data-label="Type" className="px-4 py-3">
                        <Badge variant="neutral">{m.movement_type.replace("_", " ")}</Badge>
                      </td>
                      <td
                        data-label="Delta"
                        className={`px-4 py-3 font-semibold tabular-nums ${
                          m.quantity_delta > 0 ? "text-[#435036]" : "text-danger"
                        }`}
                      >
                        {m.quantity_delta > 0 ? `+${m.quantity_delta}` : m.quantity_delta}
                      </td>
                      <td data-label="Reason" className="px-4 py-3 text-xs text-muted-coffee">
                        {m.reason}
                      </td>
                      <td data-label="Date" className="px-5 py-3 text-right text-xs text-muted-coffee">
                        {formatShortDate(m.created_at)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      ) : null}

      {tab === "suppliers" ? (
        <div className="grid gap-3 md:grid-cols-2">
          {suppliers.length === 0 ? (
            <Card className="p-6 md:col-span-2">
              <EmptyState
                icon={Truck}
                title="No suppliers added yet"
                description="Store vendor contacts to link them to your salon products."
              />
            </Card>
          ) : (
            suppliers.map((s) => (
              <Card key={s.id} className="p-4 space-y-1">
                <h3 className="font-semibold text-deep-espresso">{s.name}</h3>
                <p className="text-xs text-muted-coffee">
                  {[s.contact_name, s.phone, s.email].filter(Boolean).join(" · ") || "No contact info"}
                </p>
                {s.address ? <p className="text-xs text-muted-coffee">{s.address}</p> : null}
              </Card>
            ))
          )}
        </div>
      ) : null}

      {/* Product Dialog */}
      <Dialog open={productDialog} onOpenChange={setProductDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? "Edit product" : "Add product"}</DialogTitle>
            <DialogDescription>
              Stock quantities are updated strictly via the Stock Movement Ledger.
            </DialogDescription>
          </DialogHeader>
          <form key={editing?.id ?? "new"} action={prodAction} className="space-y-4">
            {editing ? <input type="hidden" name="id" value={editing.id} /> : null}
            {prodState.error ? <p role="alert" className="text-xs text-danger">{prodState.error}</p> : null}
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="pr-name">Product name *</Label>
                <Input id="pr-name" name="name" defaultValue={editing?.name ?? ""} required />
              </div>
              <div>
                <Label htmlFor="pr-sku">SKU</Label>
                <Input id="pr-sku" name="sku" defaultValue={editing?.sku ?? ""} />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="pr-cat">Category</Label>
                <Select id="pr-cat" name="category_id" defaultValue={editing?.category_id ?? ""}>
                  <option value="">Uncategorized</option>
                  {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </Select>
              </div>
              <div>
                <Label htmlFor="pr-sup">Supplier</Label>
                <Select id="pr-sup" name="supplier_id" defaultValue={editing?.supplier_id ?? ""}>
                  <option value="">None</option>
                  {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </Select>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-4">
              <div>
                <Label htmlFor="pr-unit">Unit</Label>
                <Input id="pr-unit" name="unit" defaultValue={editing?.unit ?? "bottle"} />
              </div>
              <div>
                <Label htmlFor="pr-cost">Cost price</Label>
                <Input id="pr-cost" name="cost_price" type="number" step="0.01" min="0" defaultValue={editing?.cost_price ?? 0} />
              </div>
              <div>
                <Label htmlFor="pr-sale">Sale price</Label>
                <Input id="pr-sale" name="sale_price" type="number" step="0.01" min="0" defaultValue={editing?.sale_price ?? 0} />
              </div>
              <div>
                <Label htmlFor="pr-thr">Low stock ≤</Label>
                <Input id="pr-thr" name="low_stock_threshold" type="number" min="0" defaultValue={editing?.low_stock_threshold ?? 5} />
              </div>
            </div>
            <div>
              <Label htmlFor="pr-exp">Expiry date (optional)</Label>
              <Input id="pr-exp" name="expiry_date" type="date" defaultValue={editing?.expiry_date ?? ""} />
            </div>
            <div className="flex flex-wrap gap-5 pt-1">
              <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
                <input type="checkbox" name="is_retail" defaultChecked={editing?.is_retail ?? true} className="h-4 w-4 accent-caramel" />
                Retail item
              </label>
              <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
                <input type="checkbox" name="is_consumable" defaultChecked={editing?.is_consumable ?? false} className="h-4 w-4 accent-caramel" />
                Service consumable
              </label>
              <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
                <input type="checkbox" name="is_active" defaultChecked={editing?.is_active ?? true} className="h-4 w-4 accent-caramel" />
                Active
              </label>
            </div>
            <div className="flex justify-end gap-2 border-t border-border pt-3">
              <Button type="button" variant="outline" onClick={() => setProductDialog(false)}>Cancel</Button>
              <Button type="submit" disabled={isSavingProd}>
                {isSavingProd ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
                Save Product
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Stock Movement Dialog */}
      <Dialog open={movementDialog} onOpenChange={setMovementDialog}>
        <DialogContent className="w-[min(94vw,28rem)]">
          <DialogHeader>
            <DialogTitle>Record stock movement</DialogTitle>
            <DialogDescription>Creates a permanent ledger entry with reason.</DialogDescription>
          </DialogHeader>
          <form action={movAction} className="space-y-4">
            <input type="hidden" name="product_id" value={movementProductId} />
            {movState.error ? <p role="alert" className="text-xs text-danger">{movState.error}</p> : null}
            <div>
              <Label htmlFor="mv-type">Movement type</Label>
              <Select id="mv-type" name="movement_type" defaultValue="purchase">
                <option value="purchase">Purchase (+)</option>
                <option value="adjustment_in">Adjustment In (+)</option>
                <option value="return_in">Return In (+)</option>
                <option value="retail_sale">Retail Sale (−)</option>
                <option value="service_consumption">Service Consumption (−)</option>
                <option value="adjustment_out">Adjustment Out (−)</option>
                <option value="expired">Expired / Damaged (−)</option>
                <option value="return_out">Return to Supplier (−)</option>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="mv-qty">Quantity *</Label>
                <Input id="mv-qty" name="quantity" type="number" step="0.01" min="0.01" required />
              </div>
              <div>
                <Label htmlFor="mv-cost">Unit cost (optional)</Label>
                <Input id="mv-cost" name="unit_cost" type="number" step="0.01" min="0" />
              </div>
            </div>
            <div>
              <Label htmlFor="mv-reason">Reason *</Label>
              <Input id="mv-reason" name="reason" placeholder="Invoice # / stocktake / consumption note" required />
            </div>
            <div className="flex justify-end gap-2 border-t border-border pt-3">
              <Button type="button" variant="outline" onClick={() => setMovementDialog(false)}>Cancel</Button>
              <Button type="submit" disabled={isSavingMov}>Record Movement</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Supplier Dialog */}
      <Dialog open={supplierDialog} onOpenChange={setSupplierDialog}>
        <DialogContent className="w-[min(94vw,26rem)]">
          <DialogHeader>
            <DialogTitle>Add supplier</DialogTitle>
          </DialogHeader>
          <form action={supAction} className="space-y-3">
            {supState.error ? <p role="alert" className="text-xs text-danger">{supState.error}</p> : null}
            <div><Label htmlFor="sp-name">Supplier name *</Label><Input id="sp-name" name="name" required /></div>
            <div><Label htmlFor="sp-contact">Contact person</Label><Input id="sp-contact" name="contact_name" /></div>
            <div className="grid grid-cols-2 gap-2">
              <div><Label htmlFor="sp-phone">Phone</Label><Input id="sp-phone" name="phone" type="tel" /></div>
              <div><Label htmlFor="sp-email">Email</Label><Input id="sp-email" name="email" type="email" /></div>
            </div>
            <div><Label htmlFor="sp-addr">Address</Label><Input id="sp-addr" name="address" /></div>
            <div className="flex justify-end gap-2 pt-2 border-t border-border">
              <Button type="button" variant="outline" onClick={() => setSupplierDialog(false)}>Cancel</Button>
              <Button type="submit" disabled={isSavingSup}>Save Supplier</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Category Dialog */}
      <Dialog open={categoryDialog} onOpenChange={setCategoryDialog}>
        <DialogContent className="w-[min(94vw,24rem)]">
          <DialogHeader>
            <DialogTitle>New product category</DialogTitle>
          </DialogHeader>
          <form action={catAction} className="space-y-3">
            {catState.error ? <p role="alert" className="text-xs text-danger">{catState.error}</p> : null}
            <div><Label htmlFor="pc-name">Category name *</Label><Input id="pc-name" name="name" required /></div>
            <div><Label htmlFor="pc-desc">Description</Label><Input id="pc-desc" name="description" /></div>
            <div className="flex justify-end gap-2 pt-2 border-t border-border">
              <Button type="button" variant="outline" onClick={() => setCategoryDialog(false)}>Cancel</Button>
              <Button type="submit" disabled={isSavingCat}>Create</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
