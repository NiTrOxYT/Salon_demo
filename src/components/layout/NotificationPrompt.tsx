"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Bell, X } from "lucide-react";

interface UnreadResponse {
  unreadCount: number;
  latest: {
    id: string;
    title: string;
    body: string;
    linkPath: string;
    createdAt: string;
  } | null;
}

const DISMISS_KEY = "salonos_notif_prompt_dismissed";

/**
 * Requests browser Notification permission (on explicit user click) for admins
 * and employees, then polls /api/notifications/unread every 25s to fire native
 * alerts when new booking requests arrive.
 */
export function NotificationPrompt() {
  const [showPrompt, setShowPrompt] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const lastSeenIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const supported = "Notification" in window;
    const dismissed = sessionStorage.getItem(DISMISS_KEY) === "1";

    if (supported && Notification.permission === "default" && !dismissed) {
      const t = setTimeout(() => setShowPrompt(true), 600);
      return () => clearTimeout(t);
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function poll() {
      try {
        const res = await fetch("/api/notifications/unread", {
          cache: "no-store",
        });
        if (!res.ok || !active) return;
        const data = (await res.json()) as UnreadResponse;
        setUnreadCount(data.unreadCount);

        if (data.latest && data.latest.id !== lastSeenIdRef.current) {
          const isInitial = lastSeenIdRef.current === null;
          lastSeenIdRef.current = data.latest.id;

          if (
            !isInitial &&
            typeof window !== "undefined" &&
            "Notification" in window &&
            Notification.permission === "granted"
          ) {
            const notice = new Notification(data.latest.title, {
              body: data.latest.body,
              icon: "/images/salon-mark-dark.webp",
              tag: data.latest.id,
            });
            notice.onclick = () => {
              window.focus();
              window.location.href = data.latest?.linkPath ?? "/notifications";
            };
          }
        }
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
  }, []);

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

  if (!showPrompt && unreadCount === 0) return null;

  return (
    <div className="mb-5 space-y-2 print:hidden">
      {showPrompt ? (
        <div
          role="region"
          aria-label="Enable booking notifications"
          className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-inner)] bg-[var(--color-obsidian-espresso)] px-4 py-3 text-warm-white"
        >
          <div className="flex items-center gap-2.5 text-[13px]">
            <Bell
              className="h-4 w-4 shrink-0 text-[var(--color-signal-terracotta)]"
              aria-hidden="true"
            />
            <span>
              Allow notifications so you get instant alerts for new booking
              requests.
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
      ) : null}

      {unreadCount > 0 ? (
        <Link
          href="/notifications"
          className="inline-flex items-center gap-2 rounded-full border border-[var(--color-signal-terracotta)]/40 bg-warm-white px-3.5 py-1.5 text-[12.5px] font-semibold text-[var(--color-obsidian-espresso)] hover:border-[var(--color-signal-terracotta)] transition-colors"
        >
          <Bell
            className="h-3.5 w-3.5 text-[var(--color-signal-terracotta)]"
            aria-hidden="true"
          />
          <span className="tabular-nums">
            {unreadCount} new {unreadCount === 1 ? "alert" : "alerts"}
          </span>
        </Link>
      ) : null}
    </div>
  );
}
