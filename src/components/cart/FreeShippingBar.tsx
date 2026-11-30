"use client";

import { Check, Truck } from "lucide-react";
import { FREE_SHIPPING_ABOVE } from "@/lib/constants";
import { useFormatPrice } from "@/lib/use-price";
import { useIsInternational } from "@/lib/use-international";
import { cn } from "@/lib/utils";

/**
 * "Add ₹X more for free shipping" with a progress bar that fills towards the store's free
 * shipping threshold (FREE_SHIPPING_ABOVE); turns into "Free shipping unlocked" once reached.
 * Renders nothing when no threshold is configured.
 */
export function FreeShippingBar({ subtotal, className }: { subtotal: number; className?: string }) {
  const formatPrice = useFormatPrice();
  const international = useIsInternational();
  // The India free-shipping threshold doesn't apply to orders abroad.
  if (international || FREE_SHIPPING_ABOVE === null || subtotal <= 0) return null;
  const remaining = Math.max(0, FREE_SHIPPING_ABOVE - subtotal);
  const done = remaining === 0;
  const pct = Math.min(100, Math.round((subtotal / FREE_SHIPPING_ABOVE) * 100));
  return (
    <div className={cn("rounded-xl bg-sand/60 px-4 py-3", className)} aria-live="polite">
      <p className="flex items-center gap-2 text-[12.5px] leading-snug text-charcoal">
        {done ? (
          <Check className="h-4 w-4 shrink-0 text-success" strokeWidth={2} aria-hidden />
        ) : (
          <Truck className="h-4 w-4 shrink-0 text-terracotta" strokeWidth={1.5} aria-hidden />
        )}
        {done ? (
          <span>
            <b className="text-success">Free shipping unlocked</b> on this order.
          </span>
        ) : (
          <span>
            Add <b className="text-terracotta">{formatPrice(remaining)}</b> more for <b>free shipping</b>
          </span>
        )}
      </p>
      <div
        className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-white"
        role="progressbar"
        aria-label="Progress to free shipping"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
      >
        <div
          className={cn(
            "h-full rounded-full transition-[width] duration-700 ease-out",
            done ? "bg-success" : "bg-gradient-to-r from-terracotta to-gold"
          )}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
