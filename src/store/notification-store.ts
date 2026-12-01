"use client";

import { create } from "zustand";
import { api } from "@/lib/account-api";
import type { AppNotification, NotificationFeed } from "@/types/account";

const POLL_MS = 60_000;

interface NotificationState {
  items: AppNotification[];
  unread: number;
  loaded: boolean;
  /** Fetch the latest feed (silently keeps the old list on a network error). */
  refresh: (limit?: number) => Promise<void>;
  markRead: (ids: string[]) => Promise<void>;
  markAllRead: () => Promise<void>;
  /** Signed out: forget everything. */
  reset: () => void;
  /** Header bells call start/stop; one shared timer runs while any bell is mounted. */
  start: () => void;
  stop: () => void;
}

let users = 0;
let timer: ReturnType<typeof setInterval> | null = null;
let lastLimit = 20;

function onVisible() {
  if (document.visibilityState === "visible") void useNotificationStore.getState().refresh(lastLimit);
}

export const useNotificationStore = create<NotificationState>()((set, get) => ({
  items: [],
  unread: 0,
  loaded: false,

  refresh: async (limit = lastLimit) => {
    lastLimit = Math.max(lastLimit, limit);
    try {
      const feed = await api<NotificationFeed>("GET", `/api/account/notifications?limit=${lastLimit}`);
      set({ items: feed.items, unread: feed.unread, loaded: true });
    } catch {
      set({ loaded: true });
    }
  },

  markRead: async (ids) => {
    const unreadIds = ids.filter((id) => get().items.some((n) => n.id === id && !n.read));
    if (!unreadIds.length) return;
    // Optimistic: the dot goes away at once.
    set((s) => ({
      items: s.items.map((n) => (unreadIds.includes(n.id) ? { ...n, read: true } : n)),
      unread: Math.max(0, s.unread - unreadIds.length),
    }));
    try {
      const res = await api<{ unread: number }>("POST", "/api/account/notifications/read", { ids: unreadIds });
      set({ unread: res.unread });
    } catch {
      /* next refresh puts it right */
    }
  },

  markAllRead: async () => {
    set((s) => ({ items: s.items.map((n) => ({ ...n, read: true })), unread: 0 }));
    try {
      const res = await api<{ unread: number }>("POST", "/api/account/notifications/read", { all: true });
      set({ unread: res.unread });
    } catch {
      /* next refresh puts it right */
    }
  },

  reset: () => set({ items: [], unread: 0, loaded: false }),

  start: () => {
    users += 1;
    if (users > 1) return;
    void get().refresh();
    timer = setInterval(() => {
      if (document.visibilityState === "visible") void get().refresh();
    }, POLL_MS);
    document.addEventListener("visibilitychange", onVisible);
  },

  stop: () => {
    users = Math.max(0, users - 1);
    if (users > 0) return;
    if (timer) clearInterval(timer);
    timer = null;
    document.removeEventListener("visibilitychange", onVisible);
  },
}));
