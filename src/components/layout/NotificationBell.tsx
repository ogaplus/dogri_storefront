"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Bell, BellOff } from "lucide-react";
import { NotificationItem } from "@/components/account/NotificationItem";
import { useAccountStore } from "@/store/account-store";
import { useNotificationStore } from "@/store/notification-store";

/**
 * Header bell (signed-in customers only): unread count, and a small panel with the latest
 * updates — replies on requests and in chat, back-in-stock sizes and order steps.
 * Closes on an outside click, Escape or a pick. The feed refreshes every minute.
 */
export function NotificationBell({ className, iconProps }: { className: string; iconProps: Record<string, unknown> }) {
  const status = useAccountStore((s) => s.status);
  const signedIn = status === "signed-in";
  const items = useNotificationStore((s) => s.items);
  const unread = useNotificationStore((s) => s.unread);
  const loaded = useNotificationStore((s) => s.loaded);
  const start = useNotificationStore((s) => s.start);
  const stop = useNotificationStore((s) => s.stop);
  const reset = useNotificationStore((s) => s.reset);
  const markAllRead = useNotificationStore((s) => s.markAllRead);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!signedIn) {
      if (status === "guest") reset();
      return;
    }
    start();
    return () => stop();
  }, [signedIn, status, start, stop, reset]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!signedIn) return null;
  const latest = items.slice(0, 6);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className={className}
      >
        <span className="relative inline-flex">
          <Bell {...iconProps} />
          {unread > 0 && (
            <span className="absolute -right-1.5 -top-1.5 grid h-[17px] min-w-[17px] place-items-center rounded-full bg-[#ab3335] px-1 text-[10px] font-bold leading-none text-white ring-2 ring-white">
              {unread > 9 ? "9+" : unread}
            </span>
          )}
        </span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Notifications"
          className="absolute right-0 top-full z-50 mt-2 w-[min(92vw,360px)] overflow-hidden rounded-xl border border-charcoal/10 bg-white text-charcoal shadow-[0_12px_32px_rgba(28,24,20,0.16)]"
        >
          <div className="flex items-center justify-between border-b border-charcoal/10 px-4 py-3">
            <p className="text-[14px] font-semibold">
              Notifications
              {unread > 0 && <span className="ml-1.5 text-[12px] font-medium text-[#ab3335]">{unread} new</span>}
            </p>
            {unread > 0 && (
              <button
                type="button"
                onClick={() => void markAllRead()}
                className="text-[12px] font-semibold underline underline-offset-4 hover:text-terracotta"
              >
                Mark all read
              </button>
            )}
          </div>

          {latest.length ? (
            <ul className="max-h-[min(60vh,420px)] divide-y divide-charcoal/10 overflow-y-auto">
              {latest.map((n) => (
                <li key={n.id}>
                  <NotificationItem item={n} compact onNavigate={() => setOpen(false)} />
                </li>
              ))}
            </ul>
          ) : (
            <div className="flex flex-col items-center px-6 py-10 text-center">
              <BellOff className="h-6 w-6 text-charcoal/50" strokeWidth={1.5} aria-hidden />
              <p className="mt-2 text-[13.5px] font-semibold">{loaded ? "You're all caught up" : "Loading…"}</p>
              {loaded && (
                <p className="mt-1 text-[12.5px] text-charcoal/70">
                  Order updates, replies and back-in-stock alerts show up here.
                </p>
              )}
            </div>
          )}

          <Link
            href="/account/notifications"
            onClick={() => setOpen(false)}
            className="block border-t border-charcoal/10 px-4 py-3 text-center text-[13px] font-semibold hover:bg-[#faf6f2] hover:text-terracotta"
          >
            See all notifications
          </Link>
        </div>
      )}
    </div>
  );
}
