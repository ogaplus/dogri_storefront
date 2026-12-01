"use client";

import { useRouter } from "next/navigation";
import { BellRing, MessageSquareWarning, MessagesSquare, Package } from "lucide-react";
import { cn } from "@/lib/utils";
import { useChatStore } from "@/store/chat-store";
import { useNotificationStore } from "@/store/notification-store";
import type { AppNotification, NotificationKind } from "@/types/account";

const KIND: Record<NotificationKind, { icon: typeof Package; tone: string }> = {
  order: { icon: Package, tone: "bg-[#f3ece6] text-[#7a4a2a]" },
  concern_reply: { icon: MessageSquareWarning, tone: "bg-[#fbeaea] text-[#ab3335]" },
  support_reply: { icon: MessagesSquare, tone: "bg-[#eaf1f6] text-[#2f5a7a]" },
  restock: { icon: BellRing, tone: "bg-[#eef4ea] text-[#3f6b34]" },
};

/** "just now", "5 min ago", "3 h ago", "2 days ago", then the date. */
export function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const min = Math.round(diff / 60_000);
  if (min < 1) return "just now";
  if (min < 60) return `${min} min ago`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  if (d < 7) return `${d} ${d === 1 ? "day" : "days"} ago`;
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

/** One notification row: tapping marks it read and opens what it is about. */
export function NotificationItem({
  item,
  onNavigate,
  compact = false,
}: {
  item: AppNotification;
  onNavigate?: () => void;
  compact?: boolean;
}) {
  const router = useRouter();
  const markRead = useNotificationStore((s) => s.markRead);
  const openChat = useChatStore((s) => s.openChat);
  const { icon: Icon, tone } = KIND[item.kind] ?? KIND.order;

  function open() {
    void markRead([item.id]);
    onNavigate?.();
    if (item.link === "#chat") openChat("live");
    else if (item.link) router.push(item.link);
  }

  return (
    <button
      type="button"
      onClick={open}
      className={cn(
        "group flex w-full items-start gap-3 text-left transition-colors hover:bg-[#faf6f2]",
        compact ? "px-4 py-3" : "px-4 py-4 sm:px-5",
        !item.read && "bg-[#fdf9f6]"
      )}
    >
      <span className={cn("mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-full", tone)}>
        <Icon className="h-4 w-4" strokeWidth={1.7} aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-start gap-2">
          <span
            className={cn(
              "min-w-0 flex-1 text-[13.5px] leading-snug text-charcoal",
              item.read ? "font-medium" : "font-semibold"
            )}
          >
            {item.title}
          </span>
          {!item.read && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[#ab3335]" aria-label="Unread" />}
        </span>
        {item.body && (
          <span className={cn("mt-0.5 block text-[12.5px] leading-snug text-charcoal/80", compact && "line-clamp-2")}>
            {item.body}
          </span>
        )}
        <span className="mt-1 block text-[11.5px] text-charcoal/60">{timeAgo(item.createdAt)}</span>
      </span>
    </button>
  );
}
