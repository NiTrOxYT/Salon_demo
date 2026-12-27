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
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-caramel">
          Operating Costs
        </p>
        <h1 className="mt-1 font-serif text-3xl sm:text-4xl font-semibold text-deep-espresso leading-tight">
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
