"use client";

import { create } from "zustand";
import { createJSONStorage, persist, type StateStorage } from "zustand/middleware";
import type { ChatMessage, SupportCustomer, SupportMessage } from "@/lib/chat/types";

/** Where the customer is inside the one chat panel. Steps replace each other; nothing stacks. */
export type ChatStep = "chat" | "care" | "live" | "callback";

export interface SupportSessionState {
  /** idle: not checked yet. checking: asking the server. guest: needs the email code. ready: signed in. */
  status: "idle" | "checking" | "guest" | "ready";
  /** Which sign-in the server used: the chat's own, or the customer's account sign-in. */
  via: "support" | "account" | null;
  customer: SupportCustomer | null;
}

interface ChatState {
  open: boolean;
  step: ChatStep;
  /** The bot conversation. Kept for the tab (sessionStorage), not for later visits. */
  messages: ChatMessage[];
  /** The bot is working on a reply. */
  typing: boolean;

  support: SupportSessionState;
  /** The conversation with the DOGRI team. Lives in memory only. */
  thread: SupportMessage[];
  /** The bot summary has been put in a message to the team already. */
  summarySent: boolean;

  openChat: (step?: ChatStep) => void;
  closeChat: () => void;
  setStep: (step: ChatStep) => void;
  addMessage: (message: ChatMessage) => void;
  setTyping: (typing: boolean) => void;
  clearConversation: () => void;

  setSupport: (patch: Partial<SupportSessionState>) => void;
  setThread: (thread: SupportMessage[]) => void;
  updateThread: (update: (thread: SupportMessage[]) => SupportMessage[]) => void;
  markSummarySent: () => void;
  resetSupport: () => void;
}

/** sessionStorage can be missing or throw (private windows, blocked storage): never let it break the chat. */
const safeSessionStorage: StateStorage = {
  getItem: (name) => {
    try {
      return window.sessionStorage.getItem(name);
    } catch {
      return null;
    }
  },
  setItem: (name, value) => {
    try {
      window.sessionStorage.setItem(name, value);
    } catch {
      // ignore: the chat still works for this page view
    }
  },
  removeItem: (name) => {
    try {
      window.sessionStorage.removeItem(name);
    } catch {
      // ignore
    }
  },
};

const MAX_STORED_MESSAGES = 40;

const noSupport: SupportSessionState = { status: "idle", via: null, customer: null };

export const useChatStore = create<ChatState>()(
  persist(
    (set) => ({
      open: false,
      step: "chat",
      messages: [],
      typing: false,
      support: noSupport,
      thread: [],
      summarySent: false,

      openChat: (step = "chat") => set({ open: true, step }),
      closeChat: () => set({ open: false }),
      setStep: (step) => set({ step }),
      addMessage: (message) =>
        set((state) => ({ messages: [...state.messages, message].slice(-MAX_STORED_MESSAGES) })),
      setTyping: (typing) => set({ typing }),
      clearConversation: () => set({ messages: [], typing: false, summarySent: false }),

      setSupport: (patch) => set((state) => ({ support: { ...state.support, ...patch } })),
      setThread: (thread) => set({ thread }),
      updateThread: (update) => set((state) => ({ thread: update(state.thread) })),
      markSummarySent: () => set({ summarySent: true }),
      resetSupport: () => set({ support: { status: "guest", via: null, customer: null }, thread: [], summarySent: false }),
    }),
    {
      name: "dogri-chat-v1",
      version: 1,
      storage: createJSONStorage(() => safeSessionStorage),
      // Only the bot conversation survives a reload of the tab.
      partialize: (state) => ({ messages: state.messages }),
      // Read after the first render (see ChatWidget) so server and client markup match.
      skipHydration: true,
    }
  )
);
