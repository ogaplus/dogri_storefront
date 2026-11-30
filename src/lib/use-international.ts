"use client";

import { useCallback } from "react";
import { BASE_CURRENCY } from "@/lib/currency";
import { useCurrencyStore } from "@/store/currency-store";
import { useInternationalStore } from "@/store/international-store";
import { calculateCartTotals } from "@/store/cart-store";
import type { CartItem, CartTotals } from "@/types";

/**
 * A visitor outside India: their display currency isn't INR (picked by them or suggested from
 * their country) and the store sells abroad. They see outside-India prices.
 */
export function useIsInternational(): boolean {
  const currency = useCurrencyStore((s) => s.currency);
  const enabled = useInternationalStore((s) => s.enabled);
  return enabled && currency !== BASE_CURRENCY;
}

/** (handle, India price) → the price this visitor sees, in INR (format it with useFormatPrice). */
export function useListingPrice(): (handle: string, indiaPrice: number) => number {
  const international = useIsInternational();
  const prices = useInternationalStore((s) => s.prices);
  return useCallback(
    (handle: string, indiaPrice: number) => (international && prices[handle] ? prices[handle] : indiaPrice),
    [international, prices]
  );
}

/**
 * For visitors outside India: false when the product ships within India only. Always true for
 * visitors in India (nothing to warn about).
 */
export function useShipsToVisitor(): (handle: string) => boolean {
  const international = useIsInternational();
  const prices = useInternationalStore((s) => s.prices);
  return useCallback((handle: string) => !international || Boolean(prices[handle]), [international, prices]);
}

/** Bag totals at the prices this visitor sees (outside India: outside-India prices, no "was" price). */
export function useCartTotals(items: CartItem[]): CartTotals {
  const international = useIsInternational();
  const prices = useInternationalStore((s) => s.prices);
  if (!international) return calculateCartTotals(items);
  return calculateCartTotals(
    items.map((item) =>
      prices[item.handle] ? { ...item, price: prices[item.handle], compareAtPrice: null } : item
    )
  );
}
