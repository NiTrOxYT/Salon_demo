import { z } from "zod";

export const membershipPlanSchema = z.object({
  name: z.string().trim().min(2, "Plan name required.").max(100),
  description: z.string().trim().max(300).optional().or(z.literal("")),
  price: z.coerce.number().finite().min(0),
  validity_days: z.coerce.number().int().min(1).max(3650),
  discount_pct: z.coerce.number().finite().min(0).max(100).default(0),
  included_credits: z.coerce.number().finite().min(0).default(0),
});

export const enrollMembershipSchema = z.object({
  customer_id: z.string().uuid("Select a customer."),
  plan_id: z.string().uuid("Select a membership plan."),
});

export const walletTxSchema = z.object({
  customer_id: z.string().uuid("Select a customer."),
  tx_type: z.enum(["credit", "debit", "refund", "adjustment"]),
  amount: z.coerce.number().finite().gt(0, "Amount must be greater than zero."),
  notes: z.string().trim().min(2, "Provide a short reason.").max(240),
});
