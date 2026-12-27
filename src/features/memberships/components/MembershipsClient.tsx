"use client";

import { useActionState, useState } from "react";
import { Crown, Plus, Wallet } from "lucide-react";
import {
  createMembershipPlanAction,
  enrollMembershipAction,
  recordWalletTransactionAction,
  type CustomerMembershipRecord,
  type MembershipPlanRecord,
  type WalletTxRecord,
} from "../actions/membership.actions";
import { formatCurrency } from "@/lib/formatting/currency";
import { formatShortDate } from "@/lib/formatting/dates";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input, Label, Select } from "@/components/ui/input";
import { EmptyState } from "@/components/shared/EmptyState";
import type { ActionResult } from "@/types/common.types";

const initialResult: ActionResult = { success: false };

interface MembershipsClientProps {
  plans: MembershipPlanRecord[];
  activeMemberships: CustomerMembershipRecord[];
  walletTransactions: WalletTxRecord[];
  customers: Array<{
    id: string;
    full_name: string;
    wallet_balance: number;
    loyalty_points: number;
  }>;
  currencyCode: string;
  canManage: boolean;
}

export function MembershipsClient({
  plans,
  activeMemberships,
  walletTransactions,
  customers,
  currencyCode,
  canManage,
}: MembershipsClientProps) {
  const [planOpen, setPlanOpen] = useState(false);
  const [enrollOpen, setEnrollOpen] = useState(false);
  const money = (v: number) => formatCurrency(v, currencyCode);

  const [planState, planAction, isSavingPlan] = useActionState(
    async (prev: ActionResult, fd: FormData) => {
      const res = await createMembershipPlanAction(prev, fd);
      if (res.success) setPlanOpen(false);
      return res;
    },
    initialResult,
  );
  const [enrollState, enrollAction, isEnrolling] = useActionState(
    async (prev: ActionResult, fd: FormData) => {
      const res = await enrollMembershipAction(prev, fd);
      if (res.success) setEnrollOpen(false);
      return res;
    },
    initialResult,
  );
  const [walletState, walletAction, isSavingWallet] = useActionState(
    recordWalletTransactionAction,
    initialResult,
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap justify-end gap-2">
        {canManage ? (
          <>
            <Button type="button" variant="outline" onClick={() => setEnrollOpen(true)} disabled={plans.length === 0 || customers.length === 0}>
              Enroll Customer
            </Button>
            <Button type="button" onClick={() => setPlanOpen(true)}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              New Plan
            </Button>
          </>
        ) : null}
      </div>

      {/* Membership Plans */}
      <div className="grid gap-4 md:grid-cols-3">
        {plans.length === 0 ? (
          <Card className="p-6 md:col-span-3">
            <EmptyState
              icon={Crown}
              title="No membership plans yet"
              description="Create prepaid packages or VIP membership tiers with validity windows, discounts, and included credits."
            />
          </Card>
        ) : (
          plans.map((p) => (
            <Card key={p.id} className="p-5 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <h3 className="font-serif text-xl font-semibold text-deep-espresso">{p.name}</h3>
                <Badge variant="caramel">{p.validity_days}d</Badge>
              </div>
              <p className="text-2xl font-semibold tabular-nums text-caramel">{money(p.price)}</p>
              {p.description ? <p className="text-xs text-muted-coffee">{p.description}</p> : null}
              <div className="flex flex-wrap gap-1.5 pt-2">
                {p.discount_pct > 0 ? <Badge variant="sage">{p.discount_pct}% off</Badge> : null}
                {p.included_credits > 0 ? <Badge variant="neutral">{money(p.included_credits)} credits</Badge> : null}
              </div>
            </Card>
          ))
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Active Enrollments */}
        <Card>
          <CardHeader>
            <CardTitle>Active Enrollments</CardTitle>
            <CardDescription>Customer memberships &amp; credit balances</CardDescription>
          </CardHeader>
          <CardContent>
            {activeMemberships.length === 0 ? (
              <p className="text-xs text-muted-coffee">No enrolled customers yet.</p>
            ) : (
              <ul className="divide-y divide-border/70">
                {activeMemberships.map((m) => (
                  <li key={m.id} className="flex items-center justify-between py-2.5 text-xs">
                    <div>
                      <p className="font-semibold text-deep-espresso">{m.customer_name}</p>
                      <p className="text-muted-coffee">{m.plan_name} · expires {formatShortDate(m.expires_on)}</p>
                    </div>
                    <Badge variant="sage">{money(m.remaining_credits)} left</Badge>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        {/* Customer Wallet Ledger */}
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Customer Wallet Ledger</CardTitle>
              <CardDescription>Prepaid credits, redemptions &amp; refunds</CardDescription>
            </div>
            <Wallet className="h-4 w-4 text-muted-coffee" aria-hidden="true" />
          </CardHeader>
          <CardContent className="space-y-4">
            {canManage && customers.length > 0 ? (
              <form action={walletAction} className="space-y-2.5 border-b border-border pb-4">
                {walletState.error ? <p role="alert" className="text-xs text-danger">{walletState.error}</p> : null}
                <div className="grid grid-cols-2 gap-2">
                  <Select name="customer_id" required className="min-h-[36px] text-xs">
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.full_name} ({money(c.wallet_balance)})
                      </option>
                    ))}
                  </Select>
                  <Select name="tx_type" defaultValue="credit" className="min-h-[36px] text-xs">
                    <option value="credit">Credit (+)</option>
                    <option value="debit">Redeem / Debit (−)</option>
                    <option value="refund">Refund (+)</option>
                  </Select>
                </div>
                <div className="grid grid-cols-[120px_1fr] gap-2">
                  <Input name="amount" type="number" step="0.01" min="0.01" placeholder="Amount" required className="min-h-[36px] text-xs" />
                  <Input name="notes" placeholder="Reason / voucher note" required className="min-h-[36px] text-xs" />
                </div>
                <Button type="submit" size="sm" variant="espresso" className="w-full" disabled={isSavingWallet}>
                  Record Wallet Entry
                </Button>
              </form>
            ) : null}

            {walletTransactions.length === 0 ? (
              <p className="text-xs text-muted-coffee">No wallet transactions yet.</p>
            ) : (
              <ul className="space-y-2">
                {walletTransactions.slice(0, 8).map((w) => (
                  <li key={w.id} className="flex items-center justify-between text-xs">
                    <div>
                      <p className="font-medium text-deep-espresso">{w.customer_name}</p>
                      <p className="text-muted-coffee">{w.tx_type} · {w.notes}</p>
                    </div>
                    <span className="font-semibold tabular-nums">
                      {w.tx_type === "debit" ? "−" : "+"}{money(w.amount)}
                      <span className="block text-[10px] font-normal text-muted-coffee text-right">
                        Bal: {money(w.balance_after)}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Create Plan Dialog */}
      <Dialog open={planOpen} onOpenChange={setPlanOpen}>
        <DialogContent className="w-[min(94vw,28rem)]">
          <DialogHeader><DialogTitle>New membership plan</DialogTitle></DialogHeader>
          <form action={planAction} className="space-y-3">
            {planState.error ? <p role="alert" className="text-xs text-danger">{planState.error}</p> : null}
            <div><Label htmlFor="mp-name">Plan name *</Label><Input id="mp-name" name="name" placeholder="Gold Sanctuary Pass" required /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label htmlFor="mp-price">Price *</Label><Input id="mp-price" name="price" type="number" step="0.01" min="0" required /></div>
              <div><Label htmlFor="mp-days">Validity (days) *</Label><Input id="mp-days" name="validity_days" type="number" min="1" defaultValue="180" required /></div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label htmlFor="mp-disc">Discount (%)</Label><Input id="mp-disc" name="discount_pct" type="number" min="0" max="100" step="0.5" defaultValue="10" /></div>
              <div><Label htmlFor="mp-cred">Included credits</Label><Input id="mp-cred" name="included_credits" type="number" min="0" step="100" defaultValue="0" /></div>
            </div>
            <div><Label htmlFor="mp-desc">Description</Label><Input id="mp-desc" name="description" /></div>
            <div className="flex justify-end gap-2 pt-2 border-t border-border">
              <Button type="button" variant="outline" onClick={() => setPlanOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={isSavingPlan}>Create Plan</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Enroll Dialog */}
      <Dialog open={enrollOpen} onOpenChange={setEnrollOpen}>
        <DialogContent className="w-[min(94vw,26rem)]">
          <DialogHeader><DialogTitle>Enroll customer</DialogTitle></DialogHeader>
          <form action={enrollAction} className="space-y-3">
            {enrollState.error ? <p role="alert" className="text-xs text-danger">{enrollState.error}</p> : null}
            <div>
              <Label htmlFor="en-cust">Customer</Label>
              <Select id="en-cust" name="customer_id" required>
                {customers.map((c) => <option key={c.id} value={c.id}>{c.full_name}</option>)}
              </Select>
            </div>
            <div>
              <Label htmlFor="en-plan">Plan</Label>
              <Select id="en-plan" name="plan_id" required>
                {plans.map((p) => <option key={p.id} value={p.id}>{p.name} ({money(p.price)})</option>)}
              </Select>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-border">
              <Button type="button" variant="outline" onClick={() => setEnrollOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={isEnrolling}>Enroll</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
