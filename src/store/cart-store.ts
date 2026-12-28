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
import { trackAddToCart } from "@/lib/tracking";

interface CartState {
  items: CartItem[];
  /** Mark one bag line for gift wrap (checkout picks it up and wraps those pieces). */
  setLineGiftWrap: (id: string, on: boolean) => void;
  /** Mark every orderable bag line for gift wrap, or clear them all. */
  setAllGiftWrap: (on: boolean) => void;
  hydrated: boolean;
  setHydrated: (value: boolean) => void;
  addItem: (params: {
    product: Pick<ProductCard, "handle" | "title" | "image">;
    option: ProductOption;
    quantity?: number;
    /** Demo only: a set combination (see CartItem.set) and its sample price. */
    set?: { key: string; label: string; choice: SetChoice; price: number } | null;
    /** All the product's options, so the bag can offer a size change. */
    allOptions?: ProductOption[];
    /** Chosen on the product page: gift wrap this line at checkout. */
    giftWrap?: boolean;
  }) => AddResult;
  removeItem: (id: string) => void;
  updateQuantity: (id: string, quantity: number) => void;
  /** Switch a line to another size / set of the same product (price follows the new size). */
  changeSize: (id: string, code: SizeCode) => void;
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

/** New items for the bag. */
function withItems(_state: unknown, items: CartItem[]) {
  return { items };
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      setLineGiftWrap: (id, on) =>
        set((state) => ({ items: state.items.map((item) => (item.id === id ? { ...item, giftWrap: on } : item)) })),
      setAllGiftWrap: (on) =>
        set((state) => ({ items: state.items.map((item) => (item.set ? item : { ...item, giftWrap: on })) })),
      hydrated: false,
      setHydrated: (value) => set({ hydrated: value }),
      addItem: ({ product, option, quantity = 1, set: combo = null, allOptions, giftWrap }) => {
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
                      options: allOptions ?? item.options,
                      giftWrap: giftWrap || item.giftWrap,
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
            options: allOptions,
            giftWrap: Boolean(giftWrap) && !lineSet,
          };
          return { items: [...state.items, item] };
        });
        if (!lineSet) {
          trackAddToCart({
            handle: product.handle,
            title: product.title,
            size: option.code,
            price,
            quantity: next - current,
            options: allOptions,
          });
        }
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
      changeSize: (id, code) =>
        set((state) => {
          const line = state.items.find((item) => item.id === id);
          const option = line?.options?.find((o) => o.code === code);
          if (!line || !option || line.set || code === line.size) return state;
          const nextId = cartItemId(line.handle, code);
          const merged = state.items.find((item) => item.id === nextId);
          const updated: CartItem = {
            ...line,
            id: nextId,
            size: code,
            price: option.price,
            compareAtPrice: option.compareAtPrice,
            availability: option.availability,
            quantity: Math.min((merged?.quantity ?? 0) + line.quantity, MAX_QUANTITY),
            giftWrap: line.giftWrap || merged?.giftWrap,
            notice: null,
          };
          return withItems(
            state,
            state.items.filter((item) => item.id !== nextId).map((item) => (item.id === id ? updated : item))
          );
        }),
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
              const backOnSale = item.availability === "Sold Out" && option.availability !== "Sold Out";
              return {
                ...item,
                options: line.options.map((o) => ({
                  code: o.code,
                  price: o.price,
                  compareAtPrice: o.compareAtPrice,
                  availability: o.availability,
                })),
                title: line.title,
                image: line.image,
                price,
                compareAtPrice: item.set ? null : option.compareAtPrice,
                availability: option.availability,
                notice: nowSoldOut
                  ? `Size ${item.size} just sold out.`
                  : priceChanged
                    ? `Price ${price < item.price ? "dropped" : "changed"} from ₹${item.price.toLocaleString("en-IN")}/- to ₹${price.toLocaleString("en-IN")}/-.`
                    : backOnSale
                      ? null
                      : item.notice ?? null,
              };
            }),
          };
        }),
      clearCart: () => set({ items: [] }),
    }),
    {
      // New key: bags saved by the old mock site have a different shape.
      name: "dogri-cart-v1",
      partialize: (state) => ({ items: state.items }),
      onRehydrateStorage: () => (state) => {
        state?.setHydrated(true);
      },
    }
  )
);
