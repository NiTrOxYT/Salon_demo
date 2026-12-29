"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, X } from "lucide-react";

interface TrackedAppointment {
  id: string;
  status: string;
  stylistName: string | null;
  servicesSummary: string | null;
  startsAt: string;
}

const DISMISS_KEY = "salonos_customer_notif_prompt_dismissed";

const STATUS_LABELS: Record<string, string> = {
  booked: "requested",
  confirmed: "confirmed",
  checked_in: "checked in",
  in_service: "in service",
  completed: "completed",
  cancelled: "cancelled",
  no_show: "marked as no show",
};

/**
 * Prompts logged-in customers on /account for browser Notification permission
 * (click-triggered for Safari/Chrome support) and polls appointment status
 * updates every 25s while the tab is open.
 */
export function CustomerNotificationPrompt() {
  const router = useRouter();
  const [showPrompt, setShowPrompt] = useState(false);
  const snapshotRef = useRef<Map<string, string> | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const supported = "Notification" in window;
    const dismissed = sessionStorage.getItem(DISMISS_KEY) === "1";

    if (supported && Notification.permission === "default" && !dismissed) {
      const t = setTimeout(() => setShowPrompt(true), 400);
      return () => clearTimeout(t);
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function poll() {
      try {
        const res = await fetch("/api/account/appointments/status", {
          cache: "no-store",
        });
        if (!res.ok || !active) return;
        const data = (await res.json()) as { appointments: TrackedAppointment[] };
        const nextMap = new Map<string, string>();
        let changed = false;

        for (const a of data.appointments) {
          const sig = `${a.status}|${a.stylistName ?? ""}`;
          nextMap.set(a.id, sig);

          if (snapshotRef.current) {
            const prevSig = snapshotRef.current.get(a.id);
            if (prevSig && prevSig !== sig) {
              changed = true;
              if (
                typeof window !== "undefined" &&
                "Notification" in window &&
                Notification.permission === "granted"
              ) {
                const label = STATUS_LABELS[a.status] ?? a.status;
                const body = [
                  a.servicesSummary || "Your appointment",
                  a.stylistName ? `with ${a.stylistName}` : "",
                ]
                  .filter(Boolean)
                  .join(" ");
                const notice = new Notification(`Booking ${label}`, {
                  body,
                  icon: "/images/salon-mark-dark.webp",
                  tag: `${a.id}-${a.status}`,
                });
                notice.onclick = () => window.focus();
              }
            }
          }
        }

        snapshotRef.current = nextMap;
        if (changed && active) router.refresh();
      } catch {
        // Silent retry on next poll
      }
    }

    void poll();
    const id = setInterval(() => {
      void poll();
    }, 25_000);

    return () => {
      active = false;
      clearInterval(id);
    };
  }, [router]);

  async function handleEnable() {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    try {
      await Notification.requestPermission();
    } finally {
      setShowPrompt(false);
    }
  }

  function handleDismiss() {
    sessionStorage.setItem(DISMISS_KEY, "1");
    setShowPrompt(false);
  }

  if (!showPrompt) return null;

  return (
    <div
      role="region"
      aria-label="Enable appointment notifications"
      className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-inner)] bg-[var(--color-obsidian-espresso)] px-4 py-3 text-warm-white"
    >
      <div className="flex items-center gap-2.5 text-[13px]">
        <Bell
          className="h-4 w-4 shrink-0 text-[var(--color-signal-terracotta)]"
          aria-hidden="true"
        />
        <span>
          Allow notifications to get instant updates when your booking is
          confirmed or assigned.
        </span>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={handleEnable}
          className="inline-flex h-8 items-center rounded-[var(--radius-control)] bg-[var(--color-signal-terracotta)] px-3 text-[12px] font-semibold text-warm-white hover:bg-[var(--color-signal-terracotta-hover)] transition-colors cursor-pointer"
        >
          Allow notifications
        </button>
        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Dismiss notification prompt"
          className="flex h-8 w-8 items-center justify-center rounded-[var(--radius-control)] text-soft-oat/65 hover:text-warm-white cursor-pointer"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
