"use client";

import { GiftWrapSummaryRow, useGiftWrapEstimate } from "@/components/cart/GiftWrapPrompt";

import Link from "next/link";
import { Lock } from "lucide-react";
import { btnPrimary } from "@/components/commerce/ui";
import { cn, formatPrice as formatInr } from "@/lib/utils";
import type { CartItem, CartTotals } from "@/types";
import { useFormatPrice, useIsConverted } from "@/lib/use-price";
import { FreeShippingBar } from "@/components/cart/FreeShippingBar";
import { BagCoupon } from "@/components/cart/BagCoupon";

interface OrderSummaryProps {
  totals: CartTotals;
  /** Bag lines, for the gift wrap row (pieces × price). */
  items?: CartItem[];
  showCheckout?: boolean;
  checkoutDisabled?: boolean;
}

/**
 * Display totals only. DOGRI prices the order on its server at checkout (sizes, shipping by
 * state, coupons).
 */
export function OrderSummary({ totals, items = [], showCheckout = true, checkoutDisabled = false }: OrderSummaryProps) {
  const formatPrice = useFormatPrice();
  const giftAmount = useGiftWrapEstimate(items);
  const converted = useIsConverted();
  return (
    <div className="self-start bg-sand/60 p-5 md:p-6 lg:sticky lg:top-28">
      <h2 className="mb-5 font-serif text-[20px] tracking-[0.05em]">Order Summary</h2>
      <FreeShippingBar subtotal={totals.subtotal} className="mb-5 bg-white/70" />
      <dl className="space-y-3 text-[13px]">
        <div className="flex justify-between gap-4">
          <dt>Subtotal ({totals.itemCount} {totals.itemCount === 1 ? "item" : "items"})</dt>
          <dd>{formatPrice(totals.subtotal)}</dd>
        </div>
        {totals.savings > 0 && (
          <div className="flex justify-between gap-4 text-terracotta">
            <dt>You save</dt>
            <dd>{formatPrice(totals.savings)}</dd>
          </div>
        )}
        <GiftWrapSummaryRow items={items} />
        <div className="flex justify-between gap-4">
          <dt>Shipping</dt>
          <dd className="text-right text-muted">Calculated at checkout</dd>
        </div>
        <div className="flex justify-between gap-4 border-t border-border pt-4 text-[15px] font-semibold">
          <dt>Estimated total</dt>
          <dd>{formatPrice(totals.subtotal + giftAmount)}</dd>
        </div>
      </dl>
      <BagCoupon className="mt-5" />
      {converted && (
        <p className="mt-3 text-[11.5px] leading-snug text-muted">
          Shown in your chosen currency for reference. You&apos;ll be charged {formatInr(totals.subtotal)} (INR) at checkout.
        </p>
      )}
      {showCheckout &&
        (checkoutDisabled ? (
          <p className="mt-6 text-[13px] text-terracotta">Remove sold-out items to continue to checkout.</p>
        ) : (
          <>
            <Link href="/checkout" className={cn(btnPrimary, "mt-6 h-12 w-full")}>
              Checkout
            </Link>
          </>
        ))}
      <p className="mt-4 flex items-center justify-center gap-2 text-center text-[11px] leading-snug text-muted">
        <Lock className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} aria-hidden /> Sign in with a one-time email code at checkout
      </p>
    </div>
  );
}
