"use client";

import { create } from "zustand";

interface InternationalState {
  /** The store sells outside India (Settings → International is on with at least one zone). */
  enabled: boolean;
  /** ISO codes the store delivers to outside India. */
  countries: string[];
  /** Outside-India price in INR per product handle; a handle missing here ships within India only. */
  prices: Record<string, number>;
  loaded: boolean;
  apply: (data: { enabled: boolean; countries: string[]; products: Record<string, number> }) => void;
}

export const useInternationalStore = create<InternationalState>()((set) => ({
  enabled: false,
  countries: [],
  prices: {},
  loaded: false,
  apply: (data) =>
    set({
      enabled: data.enabled === true && Array.isArray(data.countries) && data.countries.length > 0,
      countries: Array.isArray(data.countries) ? data.countries : [],
      prices: data.products && typeof data.products === "object" ? data.products : {},
      loaded: true,
    }),
}));
