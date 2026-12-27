"use server";

import { revalidatePath } from "next/cache";
import { requirePermission } from "@/lib/auth/session";
import { recordAuditLog } from "@/lib/db/audit";
import { query } from "@/lib/db/pool";
import type { ActionResult } from "@/types/common.types";
import { expenseSchema } from "../validations/expense.schema";

export interface ExpenseCategory {
  id: string;
  name: string;
}

export interface ExpenseRecord {
  id: string;
  category_id: string | null;
  category_name: string | null;
  title: string;
  vendor_name: string | null;
  amount: number;
  incurred_on: string;
  payment_method: string;
  reference_number: string | null;
  notes: string | null;
}

export async function listExpenses(salonId: string): Promise<{
  expenses: ExpenseRecord[];
  categories: ExpenseCategory[];
  totalThisMonth: number;
}> {
  const [expRes, catRes] = await Promise.all([
    query<{
      id: string;
      category_id: string | null;
      category_name: string | null;
      title: string;
      vendor_name: string | null;
      amount: string;
      incurred_on: Date | string;
      payment_method: string;
      reference_number: string | null;
      notes: string | null;
    }>(
      `SELECT e.id, e.category_id, c.name AS category_name, e.title, e.vendor_name,
              e.amount, e.incurred_on, e.payment_method, e.reference_number, e.notes
       FROM public.expenses e
       LEFT JOIN public.expense_categories c ON c.id = e.category_id
       WHERE e.salon_id = $1
       ORDER BY e.incurred_on DESC, e.created_at DESC
       LIMIT 100`,
      [salonId],
    ),
    query<ExpenseCategory>(
      `SELECT id, name FROM public.expense_categories
       WHERE salon_id = $1 AND is_active = true ORDER BY name ASC`,
      [salonId],
    ),
  ]);

  const monthPrefix = new Date().toISOString().slice(0, 7);
  const expenses = expRes.rows.map((r) => ({
    ...r,
    amount: Number(r.amount),
    incurred_on: new Date(r.incurred_on).toISOString().slice(0, 10),
  }));

  const totalThisMonth = expenses
    .filter((e) => e.incurred_on.startsWith(monthPrefix))
    .reduce((s, e) => s + e.amount, 0);

  return {
    expenses,
    categories: catRes.rows,
    totalThisMonth: Math.round(totalThisMonth * 100) / 100,
  };
}

export async function createExpenseAction(
  _prevState: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const session = await requirePermission("expenses:manage");
  const parsed = expenseSchema.safeParse({
    category_id: String(formData.get("category_id") ?? ""),
    title: formData.get("title"),
    vendor_name: String(formData.get("vendor_name") ?? ""),
    amount: formData.get("amount"),
    incurred_on: formData.get("incurred_on"),
    payment_method: formData.get("payment_method") ?? "bank_transfer",
    reference_number: String(formData.get("reference_number") ?? ""),
    notes: String(formData.get("notes") ?? ""),
  });

  if (!parsed.success || !session.branchId) {
    return {
      success: false,
      error: parsed.error?.issues[0]?.message ?? "Check expense fields.",
    };
  }

  try {
    const { rows } = await query<{ id: string }>(
      `INSERT INTO public.expenses (
         salon_id, branch_id, category_id, title, vendor_name, amount,
         incurred_on, payment_method, reference_number, notes, recorded_by
       ) VALUES ($1,$2,$3,$4,NULLIF($5,''),$6,$7,$8,NULLIF($9,''),NULLIF($10,''),$11)
       RETURNING id`,
      [
        session.salonId,
        session.branchId,
        parsed.data.category_id || null,
        parsed.data.title,
        parsed.data.vendor_name ?? "",
        parsed.data.amount,
        parsed.data.incurred_on,
        parsed.data.payment_method,
        parsed.data.reference_number ?? "",
        parsed.data.notes ?? "",
        session.userId,
      ],
    );
    await recordAuditLog({
      salonId: session.salonId,
      actorUserId: session.userId,
      action: "expense.created",
      entityType: "expenses",
      entityId: rows[0]?.id ?? null,
      afterState: { title: parsed.data.title, amount: parsed.data.amount },
    });
  } catch {
    return { success: false, error: "Could not save expense." };
  }

  revalidatePath("/expenses");
  revalidatePath("/reports");
  revalidatePath("/dashboard");
  return { success: true };
}
