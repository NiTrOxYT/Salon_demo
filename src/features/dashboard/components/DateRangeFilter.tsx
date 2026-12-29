"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { CalendarDays, ChevronDown } from "lucide-react";
import {
  DATE_RANGE_PRESETS,
  type DateRangePreset,
} from "@/lib/formatting/dates";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface DateRangeFilterProps {
  currentPreset: DateRangePreset;
  fromValue: string;
  toValue: string;
}

export function DateRangeFilter({
  currentPreset,
  fromValue,
  toValue,
}: DateRangeFilterProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [preset, setPreset] = useState<DateRangePreset>(currentPreset);
  const [from, setFrom] = useState(fromValue);
  const [to, setTo] = useState(toValue);

  function applyFilter(
    nextPreset: DateRangePreset,
    nextFrom?: string,
    nextTo?: string,
  ) {
    const params = new URLSearchParams(searchParams.toString());
    params.set("range", nextPreset);
    if (nextPreset === "custom" && nextFrom && nextTo) {
      params.set("from", nextFrom);
      params.set("to", nextTo);
    } else {
      params.delete("from");
      params.delete("to");
    }
    router.push(`/dashboard?${params.toString()}`);
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        applyFilter(preset, from, to);
      }}
      className="flex flex-wrap items-center gap-2"
      aria-label="Filter dashboard date range"
    >
      <div className="relative flex items-center">
        <CalendarDays
          className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-muted-coffee"
          aria-hidden="true"
        />
        <select
          aria-label="Date range preset"
          value={preset}
          onChange={(e) => {
            const val = e.target.value as DateRangePreset;
            setPreset(val);
            if (val !== "custom") {
              applyFilter(val);
            }
          }}
          className="h-10 appearance-none rounded-[var(--radius-control)] border border-[var(--color-obsidian-espresso)]/18 bg-warm-white pl-9 pr-9 text-[13px] font-medium text-[var(--color-obsidian-espresso)] transition-[border-color] duration-150 focus:border-[var(--color-signal-terracotta)] focus:outline-none cursor-pointer"
        >
          {DATE_RANGE_PRESETS.map((item) => (
            <option key={item.value} value={item.value}>
              {item.label}
            </option>
          ))}
        </select>
        <ChevronDown
          className="pointer-events-none absolute right-3 h-3.5 w-3.5 text-muted-coffee"
          aria-hidden="true"
        />
      </div>

      {preset === "custom" ? (
        <>
          <Input
            type="date"
            aria-label="Start date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className="min-h-[40px] w-36 text-xs"
            required
          />
          <Input
            type="date"
            aria-label="End date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            className="min-h-[40px] w-36 text-xs"
            required
          />
          <Button type="submit" size="sm" variant="espresso">
            Apply
          </Button>
        </>
      ) : null}
    </form>
  );
}
