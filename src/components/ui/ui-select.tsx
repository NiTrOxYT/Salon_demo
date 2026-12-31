"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, Search } from "lucide-react";
import { cn } from "@/lib/utils/cn";

export interface UiSelectOption {
  value: string;
  label: string;
  description?: string;
  disabled?: boolean;
}

interface UiSelectProps {
  id?: string;
  name?: string;
  value: string;
  onValueChange: (value: string) => void;
  options: UiSelectOption[];
  placeholder?: string;
  ariaLabel?: string;
  searchable?: boolean;
  searchPlaceholder?: string;
  disabled?: boolean;
  required?: boolean;
  className?: string;
  triggerClassName?: string;
}

interface PanelCoords {
  top: number;
  left: number;
  width: number;
  maxHeight: number;
  openUp: boolean;
}

/**
 * Fully custom React dropdown rendered in a viewport portal so it never falls
 * back to mobile OS native pickers and never clips inside modals or cards.
 */
export function UiSelect({
  id,
  name,
  value,
  onValueChange,
  options,
  placeholder = "Select an option",
  ariaLabel,
  searchable = false,
  searchPlaceholder = "Search…",
  disabled = false,
  required = false,
  className,
  triggerClassName,
}: UiSelectProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [coords, setCoords] = useState<PanelCoords | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const selected = useMemo(
    () => options.find((opt) => opt.value === value) ?? null,
    [options, value],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!searchable || !q) return options;
    return options.filter((opt) =>
      `${opt.label} ${opt.description ?? ""}`.toLowerCase().includes(q),
    );
  }, [options, searchable, search]);

  const reposition = () => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const gap = 6;
    const viewportH = window.innerHeight;
    const viewportW = window.innerWidth;
    const spaceBelow = viewportH - rect.bottom - gap - 12;
    const spaceAbove = rect.top - gap - 12;
    const openUp = spaceBelow < 180 && spaceAbove > spaceBelow;
    const width = Math.min(Math.max(rect.width, 190), viewportW - 24);
    const left = Math.max(12, Math.min(rect.left, viewportW - width - 12));
    const maxHeight = Math.max(140, Math.min(272, openUp ? spaceAbove : spaceBelow));
    const top = openUp ? rect.top - gap : rect.bottom + gap;
    setCoords({ top, left, width, maxHeight, openUp });
  };

  useLayoutEffect(() => {
    if (!open) return;
    reposition();
  }, [open]);

  useEffect(() => {
    if (!open) return;

    const handleScrollOrResize = () => reposition();
    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        panelRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    window.addEventListener("resize", handleScrollOrResize);
    window.addEventListener("scroll", handleScrollOrResize, true);
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKey);

    if (searchable) {
      requestAnimationFrame(() => searchRef.current?.focus());
    }

    return () => {
      window.removeEventListener("resize", handleScrollOrResize);
      window.removeEventListener("scroll", handleScrollOrResize, true);
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open, searchable]);

  function openMenu() {
    if (disabled) return;
    setSearch("");
    const idx = options.findIndex((o) => o.value === value && !o.disabled);
    setActiveIndex(idx >= 0 ? idx : 0);
    setOpen(true);
  }

  function pick(option: UiSelectOption) {
    if (option.disabled) return;
    onValueChange(option.value);
    setOpen(false);
    triggerRef.current?.focus();
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (!open) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp" || e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openMenu();
      }
      return;
    }

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((curr) =>
        filtered.length === 0 ? 0 : (curr + 1) % filtered.length,
      );
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((curr) =>
        filtered.length === 0 ? 0 : (curr - 1 + filtered.length) % filtered.length,
      );
    } else if (e.key === "Enter") {
      e.preventDefault();
      const target = filtered[activeIndex];
      if (target) pick(target);
    }
  }

  return (
    <div className={cn("relative", className)}>
      {name ? (
        <input type="hidden" name={name} value={value} required={required} />
      ) : null}

      <button
        ref={triggerRef}
        id={id}
        type="button"
        role="combobox"
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-controls={open ? `${id ?? "ui-select"}-listbox` : undefined}
        disabled={disabled}
        onClick={() => (open ? setOpen(false) : openMenu())}
        onKeyDown={handleKeyDown}
        className={cn(
          "flex h-10 w-full items-center justify-between gap-2 rounded-[var(--radius-control)] border border-[var(--color-obsidian-espresso)]/18 bg-warm-white px-3 text-left text-[13px] font-medium text-[var(--color-obsidian-espresso)] transition-[border-color,background-color] duration-150 hover:border-[var(--color-obsidian-espresso)]/35 focus-visible:border-[var(--color-signal-terracotta)] focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-55 cursor-pointer",
          open && "border-[var(--color-signal-terracotta)]",
          triggerClassName,
        )}
      >
        <span className={cn("truncate", !selected && "text-muted-coffee")}>
          {selected ? selected.label : placeholder}
        </span>
        <ChevronDown
          className={cn(
            "h-3.5 w-3.5 shrink-0 text-muted-coffee transition-transform duration-150",
            open && "rotate-180 text-[var(--color-signal-terracotta)]",
          )}
          aria-hidden="true"
        />
      </button>

      {open && coords && typeof document !== "undefined"
        ? createPortal(
            <div
              ref={panelRef}
              data-ui-select-portal=""
              onWheel={(e) => e.stopPropagation()}
              onTouchMove={(e) => e.stopPropagation()}
              style={{
                position: "fixed",
                left: coords.left,
                width: coords.width,
                top: coords.openUp ? undefined : coords.top,
                bottom: coords.openUp ? window.innerHeight - coords.top : undefined,
                zIndex: 80,
                pointerEvents: "auto",
              }}
              className="pointer-events-auto rounded-[12px] border border-[var(--color-obsidian-espresso)]/16 bg-warm-white shadow-[var(--shadow-elevated)] overflow-hidden"
            >
              {searchable ? (
                <div className="border-b border-[var(--color-obsidian-espresso)]/10 p-2">
                  <div className="relative">
                    <Search
                      className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-coffee"
                      aria-hidden="true"
                    />
                    <input
                      ref={searchRef}
                      type="text"
                      value={search}
                      onChange={(e) => {
                        setSearch(e.target.value);
                        setActiveIndex(0);
                      }}
                      onKeyDown={handleKeyDown}
                      placeholder={searchPlaceholder}
                      className="h-8 w-full rounded-[8px] border border-[var(--color-obsidian-espresso)]/14 bg-[var(--color-alabaster)]/70 pl-8 pr-2.5 text-[12.5px] text-[var(--color-obsidian-espresso)] placeholder:text-muted-coffee/70 focus:border-[var(--color-signal-terracotta)] focus:outline-none"
                    />
                  </div>
                </div>
              ) : null}

              <ul
                id={`${id ?? "ui-select"}-listbox`}
                role="listbox"
                style={{ maxHeight: coords.maxHeight }}
                className="overflow-y-auto p-1"
              >
                {filtered.length === 0 ? (
                  <li className="px-3 py-2.5 text-center text-[12px] text-muted-coffee">
                    No matching options
                  </li>
                ) : (
                  filtered.map((opt, idx) => {
                    const isSelected = opt.value === value;
                    const isHighlighted = idx === activeIndex;
                    return (
                      <li key={opt.value} role="option" aria-selected={isSelected}>
                        <button
                          type="button"
                          disabled={opt.disabled}
                          onMouseEnter={() => setActiveIndex(idx)}
                          onMouseDown={(e) => {
                            // Keep focus stable so Radix Dialog doesn't swallow the click
                            e.preventDefault();
                          }}
                          onClick={() => pick(opt)}
                          className={cn(
                            "flex w-full items-center justify-between gap-2 rounded-[8px] px-2.5 py-2 text-left text-[12.5px] transition-[background-color,color] duration-100 cursor-pointer disabled:cursor-not-allowed disabled:opacity-45",
                            isSelected
                              ? "bg-[var(--color-obsidian-espresso)] text-warm-white font-semibold"
                              : isHighlighted
                                ? "bg-[var(--color-alabaster)] text-[var(--color-obsidian-espresso)]"
                                : "text-[var(--color-obsidian-espresso)]",
                          )}
                        >
                          <span className="min-w-0 flex-1">
                            <span className="block truncate">{opt.label}</span>
                            {opt.description ? (
                              <span
                                className={cn(
                                  "block truncate text-[11px]",
                                  isSelected
                                    ? "text-soft-oat/70"
                                    : "text-muted-coffee",
                                )}
                              >
                                {opt.description}
                              </span>
                            ) : null}
                          </span>
                          {isSelected ? (
                            <Check
                              className="h-3.5 w-3.5 shrink-0 text-[var(--color-signal-terracotta)]"
                              aria-hidden="true"
                            />
                          ) : null}
                        </button>
                      </li>
                    );
                  })
                )}
              </ul>
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
