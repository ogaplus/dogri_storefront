"use client";

import { Check, Gift } from "lucide-react";
import { giftWrapFrom, giftWrapOn, useGiftWrap } from "@/lib/gift-wrap";
import { cn } from "@/lib/utils";

/**
 * Product page: a one-line "Gift wrap this piece" choice under the quantity. The pick travels with
 * the bag line; checkout opens with these pieces already set to be wrapped (style and note there).
 */
export function GiftWrapToggle({ checked, onChange }: { checked: boolean; onChange: (on: boolean) => void }) {
  const gift = useGiftWrap();
  if (!giftWrapOn(gift)) return null;
  const note = gift.description || "Wrapped by hand, ready to give";
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={cn(
        "group mt-4 flex w-full items-center gap-3 border px-3 py-2.5 text-left transition-colors",
        checked ? "border-terracotta bg-terracotta/[0.04]" : "border-dashed border-charcoal/30 bg-white hover:border-charcoal/60"
      )}
    >
      <span
        className={cn(
          "grid h-9 w-9 shrink-0 place-items-center transition-colors",
          checked ? "bg-terracotta text-white" : "bg-sand text-terracotta"
        )}
        aria-hidden
      >
        <Gift className="h-[18px] w-[18px]" strokeWidth={1.6} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[13px] font-semibold leading-tight">
          Make it a gift <span className="font-normal text-muted">· {giftWrapFrom(gift)}</span>
        </span>
        <span className="mt-0.5 block truncate text-[12px] leading-tight text-muted">{note}</span>
      </span>
      <span
        className={cn(
          "inline-flex h-8 shrink-0 items-center gap-1.5 px-3 text-[11px] font-semibold uppercase tracking-[0.14em] transition-colors",
          checked ? "bg-terracotta text-white" : "border border-charcoal/70 text-charcoal group-hover:bg-charcoal group-hover:text-white"
        )}
      >
        {checked ? (
          <>
            <Check className="h-3.5 w-3.5" strokeWidth={2.4} aria-hidden /> Added
          </>
        ) : (
          "Add"
        )}
      </span>
    </button>
  );
}
