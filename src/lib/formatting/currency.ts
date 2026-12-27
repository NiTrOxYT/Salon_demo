import { APP_CONFIG } from "@/config/app.config";

export function formatCurrency(
  amount: number,
  currencyCode: string = APP_CONFIG.defaultCurrency,
  locale: string = APP_CONFIG.defaultLocale,
): string {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: currencyCode,
    minimumFractionDigits: safeAmount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(safeAmount);
}

export function formatDuration(minutes: number): string {
  if (!Number.isFinite(minutes) || minutes <= 0) return "0 min";
  const hrs = Math.floor(minutes / 60);
  const mins = Math.round(minutes % 60);
  if (hrs === 0) return `${mins} min`;
  if (mins === 0) return `${hrs} hr${hrs > 1 ? "s" : ""}`;
  return `${hrs} hr ${mins} min`;
}

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function calculateTaxAmount(subtotal: number, taxRatePct: number): number {
  if (subtotal <= 0 || taxRatePct <= 0) return 0;
  return roundMoney((subtotal * taxRatePct) / 100);
}
