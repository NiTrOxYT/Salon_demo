"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import {
  InkTransition,
  type InkTransitionHandle,
} from "@/components/ui/ink-transition";

const WORKSPACE_PREFIXES = [
  "/admin",
  "/dashboard",
  "/my-day",
  "/appointments",
  "/customers",
  "/billing",
  "/employees",
  "/inventory",
  "/expenses",
  "/reports",
  "/memberships",
  "/notifications",
  "/services",
  "/settings",
];

function isWorkspacePath(pathname: string): boolean {
  return WORKSPACE_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

/**
 * Intercepts internal same-origin link clicks at the document capture phase so
 * public storefront navigations play the ink blot transition from the exact
 * click coordinates. Skips workspace/admin pages so staff navigation stays instant.
 */
export function InkTransitionProvider() {
  const router = useRouter();
  const inkRef = useRef<InkTransitionHandle>(null);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (
        e.defaultPrevented ||
        e.button !== 0 ||
        e.metaKey ||
        e.ctrlKey ||
        e.shiftKey ||
        e.altKey
      ) {
        return;
      }

      const target = e.target;
      if (!(target instanceof Element)) return;
      const anchor = target.closest("a");
      if (!anchor) return;

      if (
        anchor.hasAttribute("download") ||
        anchor.hasAttribute("data-no-ink") ||
        (anchor.target && anchor.target !== "_self")
      ) {
        return;
      }

      const rawHref = anchor.getAttribute("href");
      if (
        !rawHref ||
        rawHref.startsWith("#") ||
        rawHref.startsWith("mailto:") ||
        rawHref.startsWith("tel:")
      ) {
        return;
      }

      let dest: URL;
      try {
        dest = new URL(anchor.href, window.location.href);
      } catch {
        return;
      }

      if (dest.origin !== window.location.origin) return;

      const currentPath = window.location.pathname + window.location.search;
      const nextPath = dest.pathname + dest.search;
      if (nextPath === currentPath) return;

      if (
        isWorkspacePath(window.location.pathname) ||
        isWorkspacePath(dest.pathname)
      ) {
        return;
      }

      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        return;
      }

      e.preventDefault();
      e.stopPropagation();

      const fullTarget = nextPath + dest.hash;
      const x = e.clientX;
      const y = e.clientY;

      void inkRef.current?.run(
        () =>
          new Promise<void>((resolve) => {
            const prevUrl = window.location.pathname + window.location.search;
            router.push(fullTarget);

            // Wait for Next.js to update the URL (max 1.2s so a slow route never traps the screen).
            const started = performance.now();
            const check = () => {
              const nowUrl = window.location.pathname + window.location.search;
              if (nowUrl !== prevUrl || performance.now() - started > 1200) {
                requestAnimationFrame(() => resolve());
                return;
              }
              setTimeout(check, 24);
            };
            check();
          }),
        { x, y },
      );
    };

    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [router]);

  return (
    <InkTransition
      ref={inkRef}
      color="#14100E"
      duration={520}
      ragged={0.6}
    />
  );
}
