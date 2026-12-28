import type { Metadata } from "next";
import { format } from "date-fns";
import { requireSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/permissions/check-permission";
import { ExpensesClient, listExpenses } from "@/features/expenses";

export const metadata: Metadata = {
  title: "Expenses",
};

export default async function ExpensesPage() {
  const session = await requireSession();
  const data = await listExpenses(session.salonId);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl sm:text-4xl font-medium tracking-[-0.02em] text-deep-espresso leading-tight">
          Expenses
        </h1>
        <p className="mt-1 text-xs text-muted-coffee">
          Log rent, utilities, salaries, purchases, maintenance, and marketing
          expenses accurately.
        </p>
      </div>

      <ExpensesClient
        {...data}
        todayDate={format(new Date(), "yyyy-MM-dd")}
        currencyCode={session.currencyCode}
        canManage={hasPermission(session.role, "expenses:manage")}
      />
    </div>
  );
}
