"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { ProductCard, WishlistItem } from "@/types";
import { useHydrated } from "@/lib/use-hydrated";

type WishlistProduct = Pick<
  ProductCard,
  "handle" | "title" | "image" | "priceFrom" | "compareAtPriceFrom"
>;

interface WishlistState {
  items: WishlistItem[];
  hydrated: boolean;
  setHydrated: (value: boolean) => void;
  addItem: (product: WishlistProduct) => void;
  removeItem: (handle: string) => void;
  toggleItem: (product: WishlistProduct) => void;
  isWishlisted: (handle: string) => boolean;
  clearWishlist: () => void;
}

export const useWishlistStore = create<WishlistState>()(
  persist(
    (set, get) => ({
      items: [],
      hydrated: false,
      setHydrated: (value) => set({ hydrated: value }),
      addItem: (product) => {
        if (get().isWishlisted(product.handle)) return;
        const item: WishlistItem = {
          handle: product.handle,
          title: product.title,
          image: product.image,
          price: product.priceFrom,
          compareAtPrice: product.compareAtPriceFrom,
          addedAt: new Date().toISOString(),
        };
        set((state) => ({ items: [...state.items, item] }));
      },
      removeItem: (handle) =>
        set((state) => ({ items: state.items.filter((item) => item.handle !== handle) })),
      toggleItem: (product) => {
        if (get().isWishlisted(product.handle)) get().removeItem(product.handle);
        else get().addItem(product);
      },
      isWishlisted: (handle) => get().items.some((item) => item.handle === handle),
      clearWishlist: () => set({ items: [] }),
    }),
    {
      name: "dogri-wishlist-v1",
      partialize: (state) => ({ items: state.items }),
      onRehydrateStorage: () => (state) => {
        state?.setHydrated(true);
      },
    }
  )
);

/**
 * Whether a product is saved, safe for server rendering: the server can't see browser storage,
 * so this reports false until hydration is over (no mismatch), then the saved state.
 */
export function useIsWishlisted(handle: string): boolean {
  const saved = useWishlistStore((s) => s.items.some((item) => item.handle === handle));
  return useHydrated() && saved;
}
