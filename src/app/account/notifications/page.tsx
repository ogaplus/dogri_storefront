"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { BellOff } from "lucide-react";
import { SignInForm } from "@/components/account/SignInForm";
import { NotificationItem } from "@/components/account/NotificationItem";
import { PageLoader } from "@/components/ui/Loader";
import { cn } from "@/lib/utils";
import { useAccountStore } from "@/store/account-store";
import { useNotificationStore } from "@/store/notification-store";
import type { NotificationKind } from "@/types/account";

type Filter = "all" | "unread" | "order" | "replies" | "restock";

const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "unread", label: "Unread" },
  { id: "order", label: "Orders" },
  { id: "replies", label: "Replies" },
  { id: "restock", label: "Back in stock" },
];

const REPLY_KINDS: NotificationKind[] = ["concern_reply", "support_reply"];

/** Every notification the customer has (latest 50), with filters and "mark all read". */
export default function NotificationsPage() {
  const status = useAccountStore((s) => s.status);
  const items = useNotificationStore((s) => s.items);
  const unread = useNotificationStore((s) => s.unread);
  const loaded = useNotificationStore((s) => s.loaded);
  const refresh = useNotificationStore((s) => s.refresh);
  const markAllRead = useNotificationStore((s) => s.markAllRead);
  const [filter, setFilter] = useState<Filter>("all");

  useEffect(() => {
    if (status === "signed-in") void refresh(50);
  }, [status, refresh]);

  const shown = useMemo(
    () =>
      items.filter((n) =>
        filter === "all"
          ? true
          : filter === "unread"
            ? !n.read
            : filter === "replies"
              ? REPLY_KINDS.includes(n.kind)
              : n.kind === filter
      ),
    [items, filter]
  );

  if (status === "loading") return <PageLoader />;
  if (status === "guest") {
    return (
      <div className="container-premium flex justify-center py-12">
        <SignInForm title="Sign in to see your notifications" />
      </div>
    );
  }

  return (
    <div className="container-premium max-w-3xl py-8 md:py-12">
      <nav aria-label="Breadcrumb" className="text-[12.5px]">
        <Link href="/account" className="hover:text-terracotta hover:underline">My Account</Link>
        <span className="mx-1.5 text-muted">›</span>
        <span className="text-terracotta">Notifications</span>
      </nav>

      <div className="mt-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-serif text-[24px] tracking-[0.03em] md:text-[28px]">Notifications</h1>
          <p className="mt-1 text-[13px] text-charcoal/80">
            Order updates, replies from our team and back-in-stock alerts.
          </p>
        </div>
        {unread > 0 && (
          <button
            type="button"
            onClick={() => void markAllRead()}
            className="h-9 border border-charcoal/30 bg-white px-3.5 text-[12.5px] font-semibold transition-colors hover:border-terracotta hover:text-terracotta"
          >
            Mark all as read ({unread})
          </button>
        )}
      </div>

      <div className="mt-5 flex flex-wrap gap-2" role="tablist" aria-label="Filter notifications">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            role="tab"
            aria-selected={filter === f.id}
            onClick={() => setFilter(f.id)}
            className={cn(
              "h-8 rounded-full border px-3.5 text-[12.5px] font-semibold transition-colors",
              filter === f.id
                ? "border-charcoal bg-charcoal text-white"
                : "border-charcoal/20 bg-white text-charcoal hover:border-terracotta hover:text-terracotta"
            )}
          >
            {f.label}
            {f.id === "unread" && unread > 0 ? ` · ${unread}` : ""}
          </button>
        ))}
      </div>

      <section className="mt-5 overflow-hidden rounded-lg border border-border bg-white">
        {!loaded ? (
          <p className="px-5 py-10 text-center text-[13px]">Loading…</p>
        ) : shown.length ? (
          <ul className="divide-y divide-charcoal/10">
            {shown.map((n) => (
              <li key={n.id}>
                <NotificationItem item={n} />
              </li>
            ))}
          </ul>
        ) : (
          <div className="flex flex-col items-center px-6 py-14 text-center">
            <BellOff className="h-7 w-7 text-charcoal/50" strokeWidth={1.5} aria-hidden />
            <p className="mt-3 text-[14px] font-semibold">
              {filter === "all" ? "No notifications yet" : "Nothing here"}
            </p>
            <p className="mt-1 max-w-sm text-[12.5px] text-charcoal/70">
              {filter === "restock"
                ? "Tap “Notify me” on a sold-out size and we'll tell you here when it's back."
                : "We'll let you know here when your order moves or our team replies."}
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
