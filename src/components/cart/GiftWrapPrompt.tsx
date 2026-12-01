"use client";

import { Check } from "lucide-react";
import { giftLinePrice, giftOptionPrice, giftWrapEstimate, giftWrapOn, useGiftWrap } from "@/lib/gift-wrap";
import { useCartStore } from "@/store/cart-store";
import { cn, formatPrice } from "@/lib/utils";
import type { CartItem } from "@/types";

/** Filled gift box with a heart (gift wrap mark). */
export function GiftMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 26" className={className} aria-hidden>
      <path d="M12 7c-1.6-3.4-5.4-4.3-5.9-2.2C5.7 6.5 9 7 12 7Zm0 0c1.6-3.4 5.4-4.3 5.9-2.2C18.3 6.5 15 7 12 7Z" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
      <rect x="2" y="7.5" width="20" height="17.5" rx="1.5" fill="currentColor" />
      <path d="M12 21.2s-4.2-2.6-4.2-5.3c0-1.4 1-2.4 2.2-2.4.9 0 1.6.5 2 1.2.4-.7 1.1-1.2 2-1.2 1.2 0 2.2 1 2.2 2.4 0 2.7-4.2 5.3-4.2 5.3Z" fill="#fff" />
    </svg>
  );
}

/**
 * One bag line's gift wrap switch: "Gift wrap this item · ₹50 per piece".
 * Ticked, it reads "Gift wrapped · ₹50 × 2 = ₹100". The wrap style and a note are picked at
 * checkout; the price shown is the store's first wrap option.
 */
export function GiftWrapLineToggle({ item, className }: { item: CartItem; className?: string }) {
  const gift = useGiftWrap();
  const setLine = useCartStore((s) => s.setLineGiftWrap);
  if (!giftWrapOn(gift) || item.set) return null;
  const option = gift.options[0];
  const on = Boolean(item.giftWrap);
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => setLine(item.id, !on)}
      className={cn("group inline-flex max-w-full items-center gap-2 self-start text-left text-[12.5px]", className)}
    >
      <span
        className={cn(
          "grid h-4 w-4 shrink-0 place-items-center border transition-colors",
          on ? "border-terracotta bg-terracotta text-white" : "border-terracotta/70 bg-white group-hover:border-terracotta"
        )}
      >
        {on && <Check className="h-3 w-3" strokeWidth={3} aria-hidden />}
      </span>
      <GiftMark className="h-[17px] w-4 shrink-0 text-terracotta" />
      <span className="min-w-0">
        <span className="font-semibold text-terracotta underline-offset-4 group-hover:underline">
          {on ? "Gift wrapped" : "Gift wrap this item"}
        </span>
        <span className="text-charcoal/70"> · {giftLinePrice(option, item.quantity, on)}</span>
      </span>
    </button>
  );
}

/** "Gift wrap (3 pcs × ₹50)  ₹150" summary row for the bag (estimate; checkout has the final). */
export function GiftWrapSummaryRow({ items, className }: { items: CartItem[]; className?: string }) {
  const gift = useGiftWrap();
  if (!giftWrapOn(gift)) return null;
  const option = gift.options[0];
  const est = giftWrapEstimate(option, items);
  if (!est) return null;
  const detail =
    option.chargeMode === "per_item"
      ? `${est.pieces} ${est.pieces === 1 ? "pc" : "pcs"} × ${formatPrice(option.price)}`
      : option.chargeMode === "per_box"
        ? `${est.units} ${est.units === 1 ? "box" : "boxes"} × ${formatPrice(option.price)}`
        : `${est.pieces} ${est.pieces === 1 ? "pc" : "pcs"} · ${option.title || "per order"}`;
  return (
    <>
      <div className={cn("flex justify-between gap-4", className)}>
        <dt>
          Gift wrap <span className="text-charcoal/70">({detail})</span>
        </dt>
        <dd>{est.amount > 0 ? formatPrice(est.amount) : "FREE"}</dd>
      </div>
      {gift.options.length > 1 && (
        <div className="!mt-1">
          <dt className="sr-only">Other wrap styles</dt>
          <dd className="text-[11.5px] leading-snug text-charcoal/70">
            Change the wrap at checkout: {gift.options.map((o) => `${o.title} ${giftOptionPrice(o)}`).join(" · ")}
          </dd>
        </div>
      )}
    </>
  );
}

/** Estimated gift wrap amount for the bag (0 when nothing is ticked or wrap is off). */
export function useGiftWrapEstimate(items: CartItem[]): number {
  const gift = useGiftWrap();
  if (!giftWrapOn(gift)) return 0;
  return giftWrapEstimate(gift.options[0], items)?.amount ?? 0;
}
