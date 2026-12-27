"use server";

import { revalidatePath } from "next/cache";
import { requirePermission } from "@/lib/auth/session";
import { recordAuditLog } from "@/lib/db/audit";
import { getPool, query } from "@/lib/db/pool";
import { roundMoney } from "@/lib/formatting/currency";
import type { ActionResult } from "@/types/common.types";
import {
  enrollMembershipSchema,
  membershipPlanSchema,
  walletTxSchema,
} from "../validations/membership.schema";

export interface MembershipPlanRecord {
  id: string;
  name: string;
  description: string | null;
  price: number;
  validity_days: number;
  discount_pct: number;
  included_credits: number;
  is_active: boolean;
}

export interface CustomerMembershipRecord {
  id: string;
  customer_name: string;
  plan_name: string;
  status: string;
  starts_on: string;
  expires_on: string;
  remaining_credits: number;
}

export interface WalletTxRecord {
  id: string;
  customer_name: string;
  tx_type: string;
  amount: number;
  balance_after: number;
  notes: string | null;
  created_at: string;
}

export async function listMembershipsSnapshot(salonId: string) {
  const [plansRes, activeRes, walletRes, custRes] = await Promise.all([
    query<{
      id: string;
      name: string;
      description: string | null;
      price: string;
      validity_days: number;
      discount_pct: string;
      included_credits: string;
      is_active: boolean;
    }>(
      `SELECT id, name, description, price, validity_days, discount_pct, included_credits, is_active
       FROM public.membership_plans WHERE salon_id = $1 ORDER BY price ASC`,
      [salonId],
    ),
    query<{
      id: string;
      customer_name: string;
      plan_name: string;
      status: string;
      starts_on: Date | string;
      expires_on: Date | string;
      remaining_credits: string;
    }>(
      `SELECT cm.id, c.full_name AS customer_name, mp.name AS plan_name,
              cm.status, cm.starts_on, cm.expires_on, cm.remaining_credits
       FROM public.customer_memberships cm
       JOIN public.customers c ON c.id = cm.customer_id
       JOIN public.membership_plans mp ON mp.id = cm.plan_id
       WHERE cm.salon_id = $1
       ORDER BY cm.created_at DESC
       LIMIT 60`,
      [salonId],
    ),
    query<{
      id: string;
      customer_name: string;
      tx_type: string;
      amount: string;
      balance_after: string;
      notes: string | null;
      created_at: Date | string;
    }>(
      `SELECT w.id, c.full_name AS customer_name, w.tx_type, w.amount,
              w.balance_after, w.notes, w.created_at
       FROM public.customer_wallet_transactions w
       JOIN public.customers c ON c.id = w.customer_id
       WHERE w.salon_id = $1
       ORDER BY w.created_at DESC
       LIMIT 50`,
      [salonId],
    ),
    query<{ id: string; full_name: string; wallet_balance: string; loyalty_points: number }>(
      `SELECT id, full_name, wallet_balance, loyalty_points
       FROM public.customers WHERE salon_id = $1 ORDER BY full_name ASC LIMIT 300`,
      [salonId],
    ),
  ]);

  return {
    plans: plansRes.rows.map((p) => ({
      ...p,
      price: Number(p.price),
      discount_pct: Number(p.discount_pct),
      included_credits: Number(p.included_credits),
    })),
    activeMemberships: activeRes.rows.map((m) => ({
      ...m,
      starts_on: new Date(m.starts_on).toISOString().slice(0, 10),
      expires_on: new Date(m.expires_on).toISOString().slice(0, 10),
      remaining_credits: Number(m.remaining_credits),
    })),
    walletTransactions: walletRes.rows.map((w) => ({
      ...w,
      amount: Number(w.amount),
      balance_after: Number(w.balance_after),
      created_at: new Date(w.created_at).toISOString(),
    })),
    customers: custRes.rows.map((c) => ({
      id: c.id,
      full_name: c.full_name,
      wallet_balance: Number(c.wallet_balance),
      loyalty_points: Number(c.loyalty_points),
    })),
  };
}

export async function createMembershipPlanAction(
  _prevState: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const session = await requirePermission("memberships:manage");
  const parsed = membershipPlanSchema.safeParse({
    name: formData.get("name"),
    description: String(formData.get("description") ?? ""),
    price: formData.get("price"),
    validity_days: formData.get("validity_days"),
    discount_pct: formData.get("discount_pct") ?? 0,
    included_credits: formData.get("included_credits") ?? 0,
  });
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Check plan fields." };
  }
  try {
    const { rows } = await query<{ id: string }>(
      `INSERT INTO public.membership_plans (
         salon_id, name, description, price, validity_days, discount_pct, included_credits
       ) VALUES ($1,$2,NULLIF($3,''),$4,$5,$6,$7)
       RETURNING id`,
      [
        session.salonId,
        parsed.data.name,
        parsed.data.description ?? "",
        parsed.data.price,
        parsed.data.validity_days,
        parsed.data.discount_pct,
        parsed.data.included_credits,
      ],
    );
    await recordAuditLog({
      salonId: session.salonId,
      actorUserId: session.userId,
      action: "membership_plan.created",
      entityType: "membership_plans",
      entityId: rows[0]?.id ?? null,
      afterState: { name: parsed.data.name, price: parsed.data.price },
    });
  } catch {
    return { success: false, error: "Could not create plan." };
  }
  revalidatePath("/memberships");
  return { success: true };
}

export async function enrollMembershipAction(
  _prevState: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const session = await requirePermission("memberships:manage");
  const parsed = enrollMembershipSchema.safeParse({
    customer_id: formData.get("customer_id"),
    plan_id: formData.get("plan_id"),
  });
  if (!parsed.success) {
    return { success: false, error: "Select a customer and plan." };
  }
  try {
    const planRes = await query<{ validity_days: number; included_credits: string }>(
      "SELECT validity_days, included_credits FROM public.membership_plans WHERE id = $1 AND salon_id = $2",
      [parsed.data.plan_id, session.salonId],
    );
    const plan = planRes.rows[0];
    if (!plan) return { success: false, error: "Membership plan not found." };

    const expires = new Date();
    expires.setUTCDate(expires.getUTCDate() + Number(plan.validity_days));

    await query(
      `INSERT INTO public.customer_memberships (
         salon_id, customer_id, plan_id, status, starts_on, expires_on, remaining_credits
       ) VALUES ($1,$2,$3,'active',current_date,$4,$5)`,
      [
        session.salonId,
        parsed.data.customer_id,
        parsed.data.plan_id,
        expires.toISOString().slice(0, 10),
        Number(plan.included_credits),
      ],
    );
  } catch {
    return { success: false, error: "Could not enroll customer." };
  }
  revalidatePath("/memberships");
  return { success: true };
}

export async function recordWalletTransactionAction(
  _prevState: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const session = await requirePermission("memberships:manage");
  const parsed = walletTxSchema.safeParse({
    customer_id: formData.get("customer_id"),
    tx_type: formData.get("tx_type"),
    amount: formData.get("amount"),
    notes: formData.get("notes"),
  });
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Check wallet fields." };
  }

  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const custRes = await client.query<{ wallet_balance: string }>(
      `SELECT wallet_balance FROM public.customers
       WHERE id = $1 AND salon_id = $2 FOR UPDATE`,
      [parsed.data.customer_id, session.salonId],
    );
    const cust = custRes.rows[0];
    if (!cust) {
      await client.query("ROLLBACK");
      return { success: false, error: "Customer not found." };
    }

    const current = Number(cust.wallet_balance);
    const amt = roundMoney(parsed.data.amount);
    const isDebit = parsed.data.tx_type === "debit";
    const nextBalance = roundMoney(isDebit ? current - amt : current + amt);

    if (nextBalance < 0) {
      await client.query("ROLLBACK");
      return {
        success: false,
        error: `Insufficient wallet balance (${current.toFixed(2)}).`,
      };
    }

    await client.query(
      "UPDATE public.customers SET wallet_balance = $1 WHERE id = $2",
      [nextBalance, parsed.data.customer_id],
    );

    await client.query(
      `INSERT INTO public.customer_wallet_transactions (
         salon_id, customer_id, tx_type, amount, balance_after, notes, recorded_by
       ) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [
        session.salonId,
        parsed.data.customer_id,
        parsed.data.tx_type,
        amt,
        nextBalance,
        parsed.data.notes,
        session.userId,
      ],
    );

    await client.query("COMMIT");
  } catch {
    await client.query("ROLLBACK");
    return { success: false, error: "Could not record wallet transaction." };
  } finally {
    client.release();
  }

  revalidatePath("/memberships");
  revalidatePath(`/customers/${parsed.data.customer_id}`);
  return { success: true };
}
