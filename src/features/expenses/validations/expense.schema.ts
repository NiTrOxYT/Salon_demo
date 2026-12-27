import { z } from "zod";

export const expenseSchema = z.object({
  category_id: z.string().uuid().optional().or(z.literal("")),
  title: z.string().trim().min(2, "Expense title is required.").max(120),
  vendor_name: z.string().trim().max(100).optional().or(z.literal("")),
  amount: z.coerce.number().finite().gt(0, "Amount must be greater than zero."),
  incurred_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Select a valid date."),
  payment_method: z
    .enum(["cash", "upi", "card", "bank_transfer", "wallet", "online"])
    .default("bank_transfer"),
  reference_number: z.string().trim().max(80).optional().or(z.literal("")),
  notes: z.string().trim().max(300).optional().or(z.literal("")),
});
