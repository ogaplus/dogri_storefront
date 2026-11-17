"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

interface UIState {
  mobileNavOpen: boolean;
  searchOpen: boolean;
  cartDrawerOpen: boolean;
  /** Bag line just added, highlighted in the mini bag. */
  highlightedItemId: string | null;
  recentlyViewed: string[];
  setMobileNavOpen: (open: boolean) => void;
  setSearchOpen: (open: boolean) => void;
  openCartDrawer: (highlightedItemId?: string) => void;
  closeCartDrawer: () => void;
  addRecentlyViewed: (handle: string) => void;
}

export const useUIStore = create<UIState>()(
  persist(
    (set, get) => ({
      mobileNavOpen: false,
      searchOpen: false,
      cartDrawerOpen: false,
      highlightedItemId: null,
      recentlyViewed: [],
      setMobileNavOpen: (open) => set({ mobileNavOpen: open }),
      setSearchOpen: (open) => set({ searchOpen: open }),
      openCartDrawer: (highlightedItemId) =>
        set({ cartDrawerOpen: true, highlightedItemId: highlightedItemId ?? null }),
      closeCartDrawer: () => set({ cartDrawerOpen: false, highlightedItemId: null }),
      addRecentlyViewed: (handle) => {
        const current = get().recentlyViewed.filter((h) => h !== handle);
        set({ recentlyViewed: [handle, ...current].slice(0, 8) });
      },
    }),
    {
      // Only the recently viewed handles survive a reload.
      name: "dogri-recently-viewed-v1",
      partialize: (state) => ({ recentlyViewed: state.recentlyViewed }),
    }
  )
);
