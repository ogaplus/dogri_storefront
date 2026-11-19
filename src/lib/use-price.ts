"use client";

import { useCallback } from "react";
import { BASE_CURRENCY, formatMoney } from "@/lib/currency";
import { useCurrencyStore } from "@/store/currency-store";

/**
 * Price formatter in the shopper's display currency: `const price = useFormatPrice(); price(1295)`.
 * Amounts are always INR; before hydration (and on the server) it formats INR.
 */
export function useFormatPrice(): (amountInr: number) => string {
  const currency = useCurrencyStore((s) => s.currency);
  const rates = useCurrencyStore((s) => s.rates);
  return useCallback((amount: number) => formatMoney(amount, currency, rates), [currency, rates]);
}

/** True when prices are being shown in a currency other than the INR that checkout charges. */
export function useIsConverted(): boolean {
  return useCurrencyStore((s) => s.currency !== BASE_CURRENCY);
}
