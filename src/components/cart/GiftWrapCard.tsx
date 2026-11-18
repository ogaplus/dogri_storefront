"use client";

import { Gift } from "lucide-react";
import { SquareSwitch, demoTag } from "@/components/commerce/ui";
import { useCartStore } from "@/store/cart-store";

/**
 * DEMO: "Add gift wrap & a note". The choice is remembered on this device with the bag and is
 * never sent anywhere: gift wrapping isn't part of orders yet.
 */
export function GiftWrapCard() {
  const on = useCartStore((s) => s.giftWrap);
  const setGiftWrap = useCartStore((s) => s.setGiftWrap);
  return (
    <div className="mx-5 mb-5 flex items-start gap-3.5 border border-border bg-white/60 p-4">
      <Gift className="mt-0.5 h-[18px] w-[18px] shrink-0 text-charcoal/70" strokeWidth={1.3} aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-2">
          <span id="gift-wrap-label" className="text-[11px] uppercase tracking-[0.16em]">
            Add gift wrap &amp; a note
          </span>
          <span className={demoTag}>Coming soon</span>
        </p>
        <p id="gift-wrap-note" className="mt-1.5 text-[11.5px] leading-snug text-muted">
          Gift wrapping is coming soon — this choice isn&apos;t added to orders yet.
        </p>
      </div>
      <SquareSwitch
        checked={on}
        onChange={setGiftWrap}
        aria-labelledby="gift-wrap-label"
        aria-describedby="gift-wrap-note"
      />
    </div>
  );
}
