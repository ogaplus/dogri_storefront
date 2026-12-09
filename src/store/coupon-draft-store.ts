"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

export const MAX_BAG_COUPONS = 2;
export const COUPON_CODE_PATTERN = /^[A-Z0-9_-]{3,30}$/;

interface CouponDraftState {
  codes: string[];
  add: (code: string) => void;
  remove: (code: string) => void;
  setCodes: (codes: string[]) => void;
  clear: () => void;
}

export const useCouponDraftStore = create<CouponDraftState>()(
  persist(
    (set, get) => ({
      codes: [],
      add: (code) => {
        const next = code.trim().toUpperCase();
        const codes = get().codes;
        if (!next || codes.includes(next) || codes.length >= MAX_BAG_COUPONS) return;
        set({ codes: [...codes, next] });
      },
      remove: (code) => set({ codes: get().codes.filter((c) => c !== code) }),
      setCodes: (codes) => set({ codes: codes.slice(0, MAX_BAG_COUPONS) }),
      clear: () => set({ codes: [] }),
    }),
    {
      name: "dogri-bag-coupons-v1",
      partialize: (state) => ({ codes: state.codes }),
    }
  )
);
