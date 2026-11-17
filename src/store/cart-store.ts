"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type {
  CartItem,
  CartTotals,
  ProductCard,
  ProductLine,
  ProductOption,
  SizeCode,
} from "@/types";
import { categoryInfo, setPrice, type SetChoice } from "@/lib/set-options";

interface CartState {
  items: CartItem[];
  /**
   * DEMO ONLY: "Add gift wrap & a note" in the bag drawer. Kept on this device with the bag, never
   * sent to the account bag, the quote or an order (gift wrapping isn't offered yet).
   */
  giftWrap: boolean;
  setGiftWrap: (value: boolean) => void;
  hydrated: boolean;
  setHydrated: (value: boolean) => void;
  addItem: (params: {
    product: Pick<ProductCard, "handle" | "title" | "image">;
    option: ProductOption;
    quantity?: number;
    /** Demo only: a set combination (see CartItem.set) and its sample price. */
    set?: { key: string; label: string; choice: SetChoice; price: number } | null;
  }) => AddResult;
  removeItem: (id: string) => void;
  updateQuantity: (id: string, quantity: number) => void;
  /** Refresh display prices and availability from the latest product data. */
  syncLines: (lines: ProductLine[]) => void;
  /** Clear the price-change / sold-out notes after the shopper has seen them. */
  dismissNotices: () => void;
  clearCart: () => void;
}

/** Most pieces of one size a shopper can add (stock checks happen at checkout). */
export const MAX_QUANTITY = 10;

export interface AddResult {
  /** Quantity of this size in the bag after adding. */
  quantity: number;
  /** True when the add was cut short by MAX_QUANTITY. */
  capped: boolean;
}

export function cartItemId(handle: string, size: SizeCode, setKey?: string | null) {
  return setKey ? `${handle}:${size}:${setKey}` : `${handle}:${size}`;
}

/** Demo set-combination lines (see CartItem.set): shown in the bag, never sent to the server. */
export const isDemoLine = (item: CartItem) => Boolean(item.set);
/** The lines the Store API can actually sell. */
export const orderableLines = (items: CartItem[]) => items.filter((item) => !item.set);

export function calculateCartTotals(items: CartItem[]): CartTotals {
  return items.reduce<CartTotals>(
    (totals, item) => ({
      subtotal: totals.subtotal + item.price * item.quantity,
      savings:
        totals.savings +
        (item.compareAtPrice && item.compareAtPrice > item.price
          ? (item.compareAtPrice - item.price) * item.quantity
          : 0),
      itemCount: totals.itemCount + item.quantity,
    }),
    { subtotal: 0, savings: 0, itemCount: 0 }
  );
}

/** New items for the bag; an emptied bag also forgets the gift-wrap choice. */
function withItems(state: Pick<CartState, "giftWrap">, items: CartItem[]) {
  return { items, giftWrap: items.length > 0 && state.giftWrap };
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      giftWrap: false,
      setGiftWrap: (value) => set({ giftWrap: value }),
      hydrated: false,
      setHydrated: (value) => set({ hydrated: value }),
      addItem: ({ product, option, quantity = 1, set: combo = null }) => {
        const id = cartItemId(product.handle, option.code, combo?.key);
        const price = combo ? combo.price : option.price;
        const compareAtPrice = combo ? null : option.compareAtPrice;
        const lineSet = combo ? { key: combo.key, label: combo.label, choice: combo.choice } : null;
        const current = get().items.find((item) => item.id === id)?.quantity ?? 0;
        const next = Math.min(current + quantity, MAX_QUANTITY);
        set((state) => {
          const existing = state.items.find((item) => item.id === id);
          if (existing) {
            return {
              items: state.items.map((item) =>
                item.id === id
                  ? {
                      ...item,
                      quantity: next,
                      price,
                      compareAtPrice,
                      availability: option.availability,
                    }
                  : item
              ),
            };
          }
          const item: CartItem = {
            id,
            handle: product.handle,
            title: product.title,
            image: product.image,
            size: option.code,
            quantity: next,
            price,
            compareAtPrice,
            availability: option.availability,
            set: lineSet,
          };
          return { items: [...state.items, item] };
        });
        return { quantity: next, capped: current + quantity > MAX_QUANTITY };
      },
      dismissNotices: () =>
        set((state) => ({ items: state.items.map((item) => ({ ...item, notice: null })) })),
      removeItem: (id) =>
        set((state) => withItems(state, state.items.filter((item) => item.id !== id))),
      updateQuantity: (id, quantity) =>
        set((state) =>
          withItems(
            state,
            quantity <= 0
              ? state.items.filter((item) => item.id !== id)
              : state.items.map((item) =>
                  item.id === id
                    ? { ...item, quantity: Math.min(quantity, MAX_QUANTITY) }
                    : item
                )
          )
        ),
      syncLines: (lines) =>
        set((state) => {
          const byHandle = new Map(lines.map((line) => [line.handle, line]));
          return {
            items: state.items.map((item) => {
              const line = byHandle.get(item.handle);
              if (!line) {
                return { ...item, availability: "Sold Out", notice: "This product is no longer available." };
              }
              const option = line.options.find((o) => o.code === item.size);
              if (!option) {
                return { ...item, availability: "Sold Out", notice: `Size ${item.size} is no longer offered.` };
              }
              // Demo set lines follow the complete-suit price with the same sample add-ons.
              const price = item.set
                ? setPrice(option.price, categoryInfo(line.attributes.category), item.set.choice)
                : option.price;
              const priceChanged = price !== item.price;
              const nowSoldOut = option.availability === "Sold Out" && item.availability !== "Sold Out";
              return {
                ...item,
                title: line.title,
                image: line.image,
                price,
                compareAtPrice: item.set ? null : option.compareAtPrice,
                availability: option.availability,
                notice: nowSoldOut
                  ? `Size ${item.size} just sold out.`
                  : priceChanged
                    ? `Price ${price < item.price ? "dropped" : "changed"} from ₹${item.price.toLocaleString("en-IN")} to ₹${price.toLocaleString("en-IN")}.`
                    : item.notice ?? null,
              };
            }),
          };
        }),
      clearCart: () => set({ items: [], giftWrap: false }),
    }),
    {
      // New key: bags saved by the old mock site have a different shape.
      name: "dogri-cart-v1",
      partialize: (state) => ({ items: state.items, giftWrap: state.giftWrap }),
      onRehydrateStorage: () => (state) => {
        state?.setHydrated(true);
      },
    }
  )
);
