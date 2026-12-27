"use client";

import { useRouter } from "next/navigation";
import { Download } from "lucide-react";
import type { FinancialReportData } from "../services/report.service";
import { formatCurrency } from "@/lib/formatting/currency";
import { DATE_RANGE_PRESETS, type DateRangePreset } from "@/lib/formatting/dates";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select } from "@/components/ui/input";

function csvCell(value: string | number): string {
  const str = String(value);
  // Neutralize CSV formula injection in Excel/Sheets
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

interface ReportsClientProps {
  report: FinancialReportData;
  currentPreset: DateRangePreset;
  rangeLabel: string;
  currencyCode: string;
}

export function ReportsClient({
  report,
  currentPreset,
  rangeLabel,
  currencyCode,
}: ReportsClientProps) {
  const router = useRouter();
  const money = (v: number) => formatCurrency(v, currencyCode);

  function exportDailyCsv() {
    const header = ["Date", "Collected", "Refunds", "Expenses", "Operating Profit"];
    const rows = report.dailyRows.map((r) => [
      csvCell(r.day),
      csvCell(r.collected),
      csvCell(r.refunds),
      csvCell(r.expenses),
      csvCell(r.operatingProfit),
    ]);
    const csv = [header.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `aveniq-salonos-report-${currentPreset}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  const { summary } = report;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Select
            aria-label="Report period"
            value={currentPreset}
            onChange={(e) => router.push(`/reports?range=${e.target.value}`)}
            className="w-44 min-h-[38px] text-xs font-medium"
          >
            {DATE_RANGE_PRESETS.filter((p) => p.value !== "custom").map((p) => (
              <option key={p.value} value={p.value}>
                {p.label}
              </option>
            ))}
          </Select>
          <span className="text-xs text-muted-coffee">{rangeLabel}</span>
        </div>

        <Button type="button" variant="outline" size="sm" onClick={exportDailyCsv} disabled={report.dailyRows.length === 0}>
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          Export Daily CSV
        </Button>
      </div>

      {/* Summary Grid */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-4">
          <p className="text-[11px] uppercase tracking-wider text-muted-coffee">Collected Revenue</p>
          <p className="mt-1 font-serif text-2xl font-semibold tabular-nums text-caramel">{money(summary.collectedRevenue)}</p>
        </Card>
        <Card className="p-4">
          <p className="text-[11px] uppercase tracking-wider text-muted-coffee">Expenses</p>
          <p className="mt-1 font-serif text-2xl font-semibold tabular-nums text-deep-espresso">{money(summary.expensesTotal)}</p>
        </Card>
        <Card className="p-4">
          <p className="text-[11px] uppercase tracking-wider text-muted-coffee">Operating Profit</p>
          <p className={`mt-1 font-serif text-2xl font-semibold tabular-nums ${summary.operatingProfit >= 0 ? "text-[#435036]" : "text-danger"}`}>
            {money(summary.operatingProfit)}
          </p>
          <p className="mt-1 text-[10px] text-muted-coffee">
            Cash operating basis (not audited net profit)
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-[11px] uppercase tracking-wider text-muted-coffee">Outstanding Balances</p>
          <p className="mt-1 font-serif text-2xl font-semibold tabular-nums text-warning">{money(summary.outstandingBalances)}</p>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Payment Method Reconciliation</CardTitle>
            <CardDescription>Succeeded payments grouped by tender type</CardDescription>
          </CardHeader>
          <CardContent>
            {report.paymentReconciliation.length === 0 ? (
              <p className="text-xs text-muted-coffee">No payments in this period.</p>
            ) : (
              <ul className="divide-y divide-border/70">
                {report.paymentReconciliation.map((p) => (
                  <li key={p.method} className="flex items-center justify-between py-2.5 text-sm">
                    <span className="font-medium uppercase text-deep-espresso">
                      {p.method.replace("_", " ")}{" "}
                      <span className="text-xs font-normal text-muted-coffee">
                        ({p.txCount} tx)
                      </span>
                    </span>
                    <span className="font-semibold tabular-nums">{money(p.total)}</span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Expenses by Category</CardTitle>
            <CardDescription>Operating costs recorded in this period</CardDescription>
          </CardHeader>
          <CardContent>
            {report.expenseByCategory.length === 0 ? (
              <p className="text-xs text-muted-coffee">No expenses in this period.</p>
            ) : (
              <ul className="divide-y divide-border/70">
                {report.expenseByCategory.map((e) => (
                  <li key={e.category} className="flex items-center justify-between py-2.5 text-sm">
                    <span className="font-medium text-deep-espresso">{e.category}</span>
                    <span className="font-semibold tabular-nums">{money(e.total)}</span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="overflow-hidden">
        <CardHeader>
          <CardTitle>Daily Financial Ledger</CardTitle>
          <CardDescription>
            Collected − Refunds − Expenses = Operating Profit (not audited net profit)
          </CardDescription>
        </CardHeader>
        <div tabIndex={0} role="region" aria-label="Daily financial report" className="responsive-table-wrapper">
          {report.dailyRows.length === 0 ? (
            <p className="px-5 pb-5 text-xs text-muted-coffee">
              No financial activity in this date range.
            </p>
          ) : (
            <table className="responsive-table text-sm">
              <thead className="bg-soft-oat/60 text-left text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-coffee">
                <tr>
                  <th className="px-5 py-3 border-b border-border">Date</th>
                  <th className="px-4 py-3 border-b border-border text-right">Collected</th>
                  <th className="px-4 py-3 border-b border-border text-right">Refunds</th>
                  <th className="px-4 py-3 border-b border-border text-right">Expenses</th>
                  <th className="px-5 py-3 border-b border-border text-right">Operating Profit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {report.dailyRows.map((row) => (
                  <tr key={row.day}>
                    <th scope="row" className="px-5 py-2.5 text-left font-medium">{row.day}</th>
                    <td data-label="Collected" className="px-4 py-2.5 text-right tabular-nums text-[#435036]">{money(row.collected)}</td>
                    <td data-label="Refunds" className="px-4 py-2.5 text-right tabular-nums text-danger">{money(row.refunds)}</td>
                    <td data-label="Expenses" className="px-4 py-2.5 text-right tabular-nums">{money(row.expenses)}</td>
                    <td data-label="Operating Profit" className="px-5 py-2.5 text-right font-semibold tabular-nums">{money(row.operatingProfit)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </Card>
    </div>
  );
}
