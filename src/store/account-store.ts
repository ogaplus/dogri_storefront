"use client";

import { create } from "zustand";
import { api } from "@/lib/account-api";
import type { Customer } from "@/types/account";
import { useCartStore } from "./cart-store";
import { useWishlistStore } from "./wishlist-store";

interface MeResponse {
  customer: Customer;
  orderCount: number;
  addressCount: number;
}

interface AccountState {
  /** "loading" until the first /api/account/me answer. */
  status: "loading" | "guest" | "signed-in";
  customer: Customer | null;
  orderCount: number;
  refresh: () => Promise<void>;
  setSignedIn: (customer: Customer) => void;
  updateName: (name: string) => Promise<void>;
  signOut: () => Promise<void>;
}

export const useAccountStore = create<AccountState>()((set) => ({
  status: "loading",
  customer: null,
  orderCount: 0,
  refresh: async () => {
    try {
      const me = await api<MeResponse>("GET", "/api/account/me");
      set({ status: "signed-in", customer: me.customer, orderCount: me.orderCount });
    } catch {
      set({ status: "guest", customer: null, orderCount: 0 });
    }
  },
  setSignedIn: (customer) => set({ status: "signed-in", customer }),
  updateName: async (name) => {
    const me = await api<MeResponse>("PATCH", "/api/account/me", { name });
    set({ customer: me.customer });
  },
  signOut: async () => {
    await api("POST", "/api/auth/sign-out").catch(() => undefined);
    // The bag and wishlist stay saved on the account; clear them from this device.
    useCartStore.getState().clearCart();
    useWishlistStore.getState().clearWishlist();
    set({ status: "guest", customer: null, orderCount: 0 });
  },
}));
