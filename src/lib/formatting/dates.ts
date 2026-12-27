import {
  endOfDay,
  endOfMonth,
  format,
  isValid,
  parseISO,
  startOfDay,
  startOfMonth,
  subDays,
  subMonths,
} from "date-fns";

export type DateRangePreset =
  | "today"
  | "yesterday"
  | "7d"
  | "30d"
  | "this_month"
  | "last_month"
  | "custom";

export interface ResolvedDateRange {
  preset: DateRangePreset;
  label: string;
  start: Date;
  end: Date;
  startIso: string;
  endIso: string;
  startDateParam: string;
  endDateParam: string;
}

export const DATE_RANGE_PRESETS: ReadonlyArray<{
  value: DateRangePreset;
  label: string;
}> = [
  { value: "today", label: "Today" },
  { value: "yesterday", label: "Yesterday" },
  { value: "7d", label: "Last 7 days" },
  { value: "30d", label: "Last 30 days" },
  { value: "this_month", label: "This month" },
  { value: "last_month", label: "Previous month" },
  { value: "custom", label: "Custom range" },
];

export function resolveDateRange(
  presetParam?: string | null,
  fromParam?: string | null,
  toParam?: string | null,
  now: Date = new Date(),
): ResolvedDateRange {
  const validPreset = DATE_RANGE_PRESETS.some((p) => p.value === presetParam)
    ? (presetParam as DateRangePreset)
    : "this_month";

  let start: Date;
  let end: Date;
  let label: string;
  let preset: DateRangePreset = validPreset;

  switch (validPreset) {
    case "today":
      start = startOfDay(now);
      end = endOfDay(now);
      label = "Today";
      break;
    case "yesterday": {
      const y = subDays(now, 1);
      start = startOfDay(y);
      end = endOfDay(y);
      label = "Yesterday";
      break;
    }
    case "7d":
      start = startOfDay(subDays(now, 6));
      end = endOfDay(now);
      label = "Last 7 days";
      break;
    case "30d":
      start = startOfDay(subDays(now, 29));
      end = endOfDay(now);
      label = "Last 30 days";
      break;
    case "last_month": {
      const prev = subMonths(now, 1);
      start = startOfMonth(prev);
      end = endOfMonth(prev);
      label = format(prev, "MMMM yyyy");
      break;
    }
    case "custom": {
      const parsedFrom = fromParam ? parseISO(fromParam) : null;
      const parsedTo = toParam ? parseISO(toParam) : null;
      if (parsedFrom && isValid(parsedFrom) && parsedTo && isValid(parsedTo)) {
        start = startOfDay(parsedFrom <= parsedTo ? parsedFrom : parsedTo);
        end = endOfDay(parsedFrom <= parsedTo ? parsedTo : parsedFrom);
        label = `${format(start, "dd MMM")} – ${format(end, "dd MMM yyyy")}`;
      } else {
        preset = "this_month";
        start = startOfMonth(now);
        end = endOfDay(now);
        label = format(now, "MMMM yyyy");
      }
      break;
    }
    case "this_month":
    default:
      start = startOfMonth(now);
      end = endOfDay(now);
      label = format(now, "MMMM yyyy");
      break;
  }

  return {
    preset,
    label,
    start,
    end,
    startIso: start.toISOString(),
    endIso: end.toISOString(),
    startDateParam: format(start, "yyyy-MM-dd"),
    endDateParam: format(end, "yyyy-MM-dd"),
  };
}

export function formatShortDate(iso: string | Date): string {
  const date = typeof iso === "string" ? parseISO(iso) : iso;
  if (!isValid(date)) return "—";
  return format(date, "dd MMM yyyy");
}

export function formatShortTime(iso: string | Date): string {
  const date = typeof iso === "string" ? parseISO(iso) : iso;
  if (!isValid(date)) return "—";
  return format(date, "hh:mm a");
}
