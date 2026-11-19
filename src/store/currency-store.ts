"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { BASE_CURRENCY, CURRENCY_CODES, FALLBACK_RATES } from "@/lib/currency";

interface CurrencyState {
  /** Display currency code. */
  currency: string;
  /** True once the shopper picked a currency themselves (then the geo suggestion never overrides it). */
  chosen: boolean;
  /** Units per 1 INR. */
  rates: Record<string, number>;
  ratesLoaded: boolean;
  setCurrency: (code: string) => void;
  /** Applies the rates feed, and the visitor's suggested currency unless they already chose one. */
  applyFeed: (rates: Record<string, number>, suggested: string) => void;
}

export const useCurrencyStore = create<CurrencyState>()(
  persist(
    (set, get) => ({
      currency: BASE_CURRENCY,
      chosen: false,
      rates: FALLBACK_RATES,
      ratesLoaded: false,
      setCurrency: (code) => {
        if (CURRENCY_CODES.has(code)) set({ currency: code, chosen: true });
      },
      applyFeed: (rates, suggested) =>
        set({
          rates,
          ratesLoaded: true,
          ...(get().chosen || !CURRENCY_CODES.has(suggested) ? {} : { currency: suggested }),
        }),
    }),
    {
      name: "dogri-currency-v1",
      partialize: (s) => ({ currency: s.currency, chosen: s.chosen }),
      // Rehydrated by CurrencySync after mount, so the first client render matches the server (INR).
      skipHydration: true,
    }
  )
);
