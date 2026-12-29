"use client";

import { useMemo, useState } from "react";
import { Check, ChevronDown, Plus, Search, X } from "lucide-react";
import { formatDuration } from "@/lib/formatting/currency";
import {
  filterAndGroupServices,
  getCategoryOptions,
  type BookableService,
} from "./service-picker.utils";

const INITIAL_ROWS_PER_CATEGORY = 10;

interface ServicePickerProps {
  services: BookableService[];
  selectedServiceIds: string[];
  onToggleService: (id: string) => void;
  onClearAll: () => void;
  formatMoney: (value: number) => string;
}

export function ServicePicker({
  services,
  selectedServiceIds,
  onToggleService,
  onClearAll,
  formatMoney,
}: ServicePickerProps) {
  const categories = useMemo(() => getCategoryOptions(services), [services]);
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [openCategory, setOpenCategory] = useState<string | null>(
    categories[0]?.name ?? null,
  );
  const [expandedLimits, setExpandedLimits] = useState<Record<string, boolean>>({});

  const selectedSet = useMemo(
    () => new Set(selectedServiceIds),
    [selectedServiceIds],
  );
  const selectedServices = useMemo(
    () => services.filter((s) => selectedSet.has(s.id)),
    [services, selectedSet],
  );
  const groups = useMemo(
    () => filterAndGroupServices(services, selectedCategory, searchQuery),
    [services, selectedCategory, searchQuery],
  );

  const isFiltered = selectedCategory !== "all" || searchQuery.trim().length > 0;
  const totalMatches = groups.reduce((sum, g) => sum + g.services.length, 0);

  return (
    <section className="space-y-5 border-t border-[var(--color-obsidian-espresso)]/15 pt-7">
      {/* Header */}
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <div className="space-y-1">
          <h2 className="font-display text-[clamp(1.5rem,2.4vw,1.9rem)] font-semibold tracking-[-0.025em] text-[var(--color-obsidian-espresso)]">
            Choose services
          </h2>
          <p className="text-[13.5px] text-muted-coffee">
            Browse by category or search to add one or more services.
          </p>
        </div>
        <div className="flex items-center gap-3 text-[12.5px] font-medium tabular-nums">
          <span className="rounded-full bg-[var(--color-obsidian-espresso)] px-3 py-1 text-warm-white">
            {selectedServiceIds.length} selected
          </span>
          {selectedServiceIds.length > 0 ? (
            <button
              type="button"
              onClick={onClearAll}
              className="text-muted-coffee underline underline-offset-4 hover:text-[var(--color-obsidian-espresso)] transition-colors cursor-pointer"
            >
              Clear
            </button>
          ) : null}
        </div>
      </div>

      {/* Selected removable chips — keeps picks visible even with 150+ services */}
      {selectedServices.length > 0 ? (
        <div
          aria-label="Selected services"
          className="flex flex-wrap gap-2"
        >
          {selectedServices.map((svc) => (
            <button
              key={svc.id}
              type="button"
              onClick={() => onToggleService(svc.id)}
              aria-label={`Remove ${svc.name}`}
              className="inline-flex max-w-full items-center gap-2 rounded-full border border-[var(--color-signal-terracotta)]/40 bg-warm-white py-1.5 pl-3.5 pr-2.5 text-[12.5px] font-medium text-[var(--color-obsidian-espresso)] hover:border-[var(--color-signal-terracotta)] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-signal-terracotta)]"
            >
              <span className="truncate">{svc.name}</span>
              <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[var(--color-signal-terracotta)]/14 text-[var(--color-signal-terracotta)]">
                <X className="h-2.5 w-2.5" strokeWidth={3} aria-hidden="true" />
              </span>
            </button>
          ))}
        </div>
      ) : null}

      {/* Category dropdown + instant search bar */}
      <div className="grid gap-3 sm:grid-cols-12">
        <div className="relative sm:col-span-5">
          <label htmlFor="booking-category-select" className="sr-only">
            Filter by category
          </label>
          <select
            id="booking-category-select"
            value={selectedCategory}
            onChange={(e) => {
              const next = e.target.value;
              setSelectedCategory(next);
              if (next !== "all") {
                setOpenCategory(next);
              }
            }}
            className="h-12 w-full appearance-none rounded-[var(--radius-control)] border border-[var(--color-obsidian-espresso)]/18 bg-warm-white pl-4 pr-10 text-[max(1rem,0.875rem)] sm:text-[14px] font-medium text-[var(--color-obsidian-espresso)] transition-[border-color] duration-150 focus:border-[var(--color-signal-terracotta)] focus:outline-none cursor-pointer"
          >
            <option value="all">
              All categories ({services.length})
            </option>
            {categories.map((cat) => (
              <option key={cat.name} value={cat.name}>
                {cat.name} ({cat.count})
              </option>
            ))}
          </select>
          <ChevronDown
            className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-coffee"
            aria-hidden="true"
          />
        </div>

        <div className="relative sm:col-span-7">
          <label htmlFor="booking-service-search" className="sr-only">
            Search services
          </label>
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-coffee"
            aria-hidden="true"
          />
          <input
            id="booking-service-search"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search haircuts, facial, beard…"
            className="h-12 w-full rounded-[var(--radius-control)] border border-[var(--color-obsidian-espresso)]/18 bg-warm-white pl-10 pr-10 text-[max(1rem,0.875rem)] sm:text-[14px] text-[var(--color-obsidian-espresso)] placeholder:text-muted-coffee/65 transition-[border-color] duration-150 focus:border-[var(--color-signal-terracotta)] focus:outline-none"
          />
          {searchQuery ? (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-muted-coffee hover:bg-soft-oat hover:text-[var(--color-obsidian-espresso)] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          ) : null}
        </div>
      </div>

      {/* Results counter when filtering */}
      {isFiltered ? (
        <div className="flex items-center justify-between gap-3 text-[12.5px] text-muted-coffee">
          <span className="tabular-nums">
            {totalMatches} {totalMatches === 1 ? "service" : "services"} found
          </span>
          <button
            type="button"
            onClick={() => {
              setSelectedCategory("all");
              setSearchQuery("");
            }}
            className="font-semibold text-[var(--color-obsidian-espresso)] underline underline-offset-4 hover:text-[var(--color-signal-terracotta)] cursor-pointer"
          >
            Reset filter
          </button>
        </div>
      ) : null}

      {/* Hairline-divided category accordions & rows */}
      {groups.length === 0 ? (
        <div className="rounded-[var(--radius-outer)] border border-dashed border-[var(--color-obsidian-espresso)]/22 bg-warm-white/60 px-6 py-10 text-center space-y-2">
          <p className="font-display text-[17px] font-semibold text-[var(--color-obsidian-espresso)]">
            No matching services
          </p>
          <p className="text-[13px] text-muted-coffee">
            Try a different keyword or switch back to all categories.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-[var(--color-obsidian-espresso)]/12 border-t border-b border-[var(--color-obsidian-espresso)]/12">
          {groups.map((group) => {
            const isOpen = isFiltered || openCategory === group.category;
            const pickedInGroup = group.services.filter((s) =>
              selectedSet.has(s.id),
            ).length;
            const showAllInGroup =
              isFiltered || Boolean(expandedLimits[group.category]);
            const visibleServices = showAllInGroup
              ? group.services
              : group.services.slice(0, INITIAL_ROWS_PER_CATEGORY);
            const hiddenCount = group.services.length - visibleServices.length;

            return (
              <div key={group.category} className="min-w-0">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  disabled={isFiltered}
                  onClick={() =>
                    setOpenCategory((curr) =>
                      curr === group.category ? null : group.category,
                    )
                  }
                  className="flex min-h-[60px] w-full items-center justify-between gap-4 py-3.5 text-left transition-colors hover:text-[var(--color-signal-terracotta)] disabled:hover:text-[var(--color-obsidian-espresso)] cursor-pointer disabled:cursor-default focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--color-signal-terracotta)]"
                >
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 min-w-0">
                    <span className="font-display text-[18px] sm:text-[20px] font-semibold tracking-[-0.02em] text-[var(--color-obsidian-espresso)]">
                      {group.category}
                    </span>
                    <span className="text-[12.5px] font-medium text-muted-coffee tabular-nums">
                      {group.services.length}{" "}
                      {group.services.length === 1 ? "item" : "items"}
                    </span>
                    {pickedInGroup > 0 ? (
                      <span className="rounded-full bg-[var(--color-signal-terracotta)]/14 px-2.5 py-0.5 text-[11.5px] font-semibold text-[var(--color-signal-terracotta)] tabular-nums">
                        {pickedInGroup} added
                      </span>
                    ) : null}
                  </div>
                  {!isFiltered ? (
                    <ChevronDown
                      aria-hidden="true"
                      className={`h-5 w-5 shrink-0 text-muted-coffee transition-transform duration-200 motion-reduce:transition-none ${
                        isOpen ? "rotate-180 text-[var(--color-obsidian-espresso)]" : ""
                      }`}
                    />
                  ) : null}
                </button>

                {/* Smooth compositor-friendly accordion reveal */}
                <div
                  className={`grid transition-[grid-template-rows,opacity] duration-250 ease-out motion-reduce:transition-none ${
                    isOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
                  }`}
                >
                  <div className="overflow-hidden">
                    <ul className="pb-4 divide-y divide-[var(--color-obsidian-espresso)]/8">
                      {visibleServices.map((svc) => {
                        const active = selectedSet.has(svc.id);
                        return (
                          <li key={svc.id}>
                            <button
                              type="button"
                              aria-pressed={active}
                              onClick={() => onToggleService(svc.id)}
                              className={`group flex w-full items-center justify-between gap-4 rounded-[var(--radius-inner)] px-3 py-3.5 text-left transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--color-signal-terracotta)] ${
                                active
                                  ? "bg-[var(--color-soft-oat)]"
                                  : "hover:bg-warm-white/75"
                              }`}
                            >
                              <div className="min-w-0 flex-1 space-y-1">
                                <p className="text-[15px] font-semibold leading-snug text-[var(--color-obsidian-espresso)]">
                                  {svc.name}
                                </p>
                                {svc.description ? (
                                  <p className="text-[12.5px] leading-relaxed text-muted-coffee line-clamp-1 sm:line-clamp-2">
                                    {svc.description}
                                  </p>
                                ) : null}
                                <p className="text-[12px] font-medium text-muted-coffee/90 tabular-nums">
                                  {formatDuration(svc.duration_minutes)}
                                </p>
                              </div>

                              <div className="flex shrink-0 items-center gap-3">
                                <span className="text-[15px] font-bold text-[var(--color-obsidian-espresso)] tabular-nums">
                                  {formatMoney(svc.price)}
                                </span>
                                <span
                                  aria-hidden="true"
                                  className={`flex h-9 w-9 items-center justify-center rounded-full border transition-[background-color,border-color,color,transform] duration-150 motion-reduce:transition-none group-active:scale-95 ${
                                    active
                                      ? "border-[var(--color-signal-terracotta)] bg-[var(--color-signal-terracotta)] text-warm-white"
                                      : "border-[var(--color-obsidian-espresso)]/22 bg-warm-white text-[var(--color-obsidian-espresso)] group-hover:border-[var(--color-signal-terracotta)] group-hover:text-[var(--color-signal-terracotta)]"
                                  }`}
                                >
                                  {active ? (
                                    <Check className="h-4 w-4" strokeWidth={2.75} />
                                  ) : (
                                    <Plus className="h-4 w-4" strokeWidth={2.25} />
                                  )}
                                </span>
                              </div>
                            </button>
                          </li>
                        );
                      })}
                    </ul>

                    {hiddenCount > 0 ? (
                      <div className="pb-4">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedLimits((prev) => ({
                              ...prev,
                              [group.category]: true,
                            }))
                          }
                          className="inline-flex h-10 items-center rounded-[var(--radius-control)] border border-[var(--color-obsidian-espresso)]/18 bg-warm-white px-4 text-[13px] font-semibold text-[var(--color-obsidian-espresso)] hover:border-[var(--color-obsidian-espresso)] transition-colors cursor-pointer"
                        >
                          Show {hiddenCount} more in {group.category}
                        </button>
                      </div>
                    ) : null}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
