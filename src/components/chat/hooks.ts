"use client";

import { useEffect, useState, useSyncExternalStore, type RefObject } from "react";
import { getSupportStatus, type SupportStatus } from "@/lib/support-hours";

/**
 * Customer care status. Asks the server for the time (a wrong clock on the visitor's device
 * can't show the wrong state), then re-evaluates every 30 seconds in India time.
 * Null until the first answer.
 */
export function useSupportStatus(): SupportStatus | null {
  const [status, setStatus] = useState<SupportStatus | null>(null);

  useEffect(() => {
    let skew = 0;
    let cancelled = false;
    let timer: ReturnType<typeof setInterval> | undefined;
    const compute = () => setStatus(getSupportStatus(new Date(Date.now() + skew)));

    (async () => {
      try {
        const response = await fetch("/api/support/hours", { cache: "no-store" });
        const json = (await response.json()) as { data?: { now?: string } };
        const serverNow = Date.parse(json.data?.now ?? "");
        if (Number.isFinite(serverNow)) skew = serverNow - Date.now();
      } catch {
        // Fall back to the device clock.
      }
      if (cancelled) return;
      compute();
      timer = setInterval(compute, 30_000);
    })();

    return () => {
      cancelled = true;
      if (timer) clearInterval(timer);
    };
  }, []);

  return status;
}

const FOCUSABLE =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

function focusable(root: HTMLElement): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
    (el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== "hidden"
  );
}

/** Keeps Tab inside the panel and calls onEscape for Esc. */
export function useFocusTrap(ref: RefObject<HTMLElement | null>, onEscape: () => void) {
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        onEscape();
        return;
      }
      if (event.key !== "Tab") return;
      const items = focusable(root);
      if (items.length === 0) {
        event.preventDefault();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      const outside = !root.contains(active);
      if (event.shiftKey && (active === first || outside)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (active === last || outside)) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [ref, onEscape]);
}

const MOBILE_QUERY = "(max-width: 767px)";

function subscribeMobile(callback: () => void) {
  const query = window.matchMedia(MOBILE_QUERY);
  query.addEventListener("change", callback);
  return () => query.removeEventListener("change", callback);
}

/** True below the md breakpoint, where the panel is a full-screen sheet. */
export function useIsMobile(): boolean {
  return useSyncExternalStore(
    subscribeMobile,
    () => window.matchMedia(MOBILE_QUERY).matches,
    () => false
  );
}

/**
 * On phones the on-screen keyboard shrinks the visual viewport but not the layout viewport, so
 * the sheet follows the visual viewport (via CSS variables) to keep the message box in view.
 */
export function useVisualViewport(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    const viewport = window.visualViewport;
    if (!viewport) return;
    const root = document.documentElement;
    const update = () => {
      root.style.setProperty("--chat-vh", `${viewport.height}px`);
      root.style.setProperty("--chat-top", `${viewport.offsetTop}px`);
    };
    update();
    viewport.addEventListener("resize", update);
    viewport.addEventListener("scroll", update);
    return () => {
      viewport.removeEventListener("resize", update);
      viewport.removeEventListener("scroll", update);
      root.style.removeProperty("--chat-vh");
      root.style.removeProperty("--chat-top");
    };
  }, [enabled]);
}

/** Stops the page behind a full-screen sheet from scrolling. */
export function useBodyScrollLock(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [enabled]);
}
