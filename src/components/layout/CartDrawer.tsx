"use client";

import Link from "next/link";
import { Info, RotateCcw, ShieldCheck, ShoppingBag, Truck, X } from "lucide-react";
import { useEffect, useRef } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import { GiftWrapCard } from "@/components/cart/GiftWrapCard";
import { PairItWith } from "@/components/cart/PairItWith";
import { usePairItWith } from "@/components/cart/use-pair-it-with";
import { QtyStepper, btnOutline, btnPrimary, textAction } from "@/components/commerce/ui";
import { StoreImage } from "@/components/ui/StoreImage";
import { cn, formatPrice } from "@/lib/utils";
import { MAX_QUANTITY, calculateCartTotals, isDemoLine, useCartStore } from "@/store/cart-store";
import { useUIStore } from "@/store/ui-store";

const TRUST = [
  { icon: RotateCcw, label: "7-day easy returns" },
  { icon: ShieldCheck, label: "Secure checkout" },
  { icon: Truck, label: "Ships across India" },
];

/** Mini bag: slides in after "Add to Bag" and from the header bag icon. */
export function CartDrawer() {
  const open = useUIStore((s) => s.cartDrawerOpen);
  const highlightedId = useUIStore((s) => s.highlightedItemId);
  const close = useUIStore((s) => s.closeCartDrawer);
  const items = useCartStore((s) => s.items);
  const updateQuantity = useCartStore((s) => s.updateQuantity);
  const removeItem = useCartStore((s) => s.removeItem);
  const reduce = useReducedMotion();
  const panelRef = useRef<HTMLElement>(null);
  const picks = usePairItWith(
    items.map((item) => item.handle),
    open
  );

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    panelRef.current?.focus();
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [open, close]);

  // Newest first, so the line just added is at the top.
  const lines = [...items].reverse();
  const totals = calculateCartTotals(items);
  const hasSoldOut = items.some((item) => item.availability === "Sold Out");
  const hasDemo = items.some(isDemoLine);
  const checkoutLabel = `Checkout · ${formatPrice(totals.subtotal)}`;

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[70]">
          <motion.button
            type="button"
            aria-label="Close bag"
            className="absolute inset-0 bg-charcoal/40"
            onClick={close}
            initial={reduce ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
          />
          <motion.aside
            ref={panelRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-label="Shopping bag"
            className="absolute right-0 top-0 flex h-full w-full max-w-[420px] flex-col bg-ivory shadow-2xl outline-none"
            initial={reduce ? false : { x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="flex items-center justify-between border-b border-border px-5 py-4">
              <h2 className="font-serif text-[20px] tracking-[0.05em]">
                Your Bag{totals.itemCount > 0 && <span className="ml-1.5 font-sans text-[13px] text-muted">({totals.itemCount})</span>}
              </h2>
              <button
                type="button"
                aria-label="Close"
                onClick={close}
                className="p-1 transition-colors hover:text-terracotta"
              >
                <X className="h-5 w-5" strokeWidth={1.5} />
              </button>
            </div>

            {lines.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
                <ShoppingBag className="h-9 w-9 text-charcoal/45" strokeWidth={1.2} aria-hidden />
                <p className="font-serif text-[20px] tracking-[0.04em]">Your bag is empty</p>
                <Link href="/collections/all" onClick={close} className={cn(btnOutline, "mt-2 h-11 px-8")}>
                  Start shopping
                </Link>
              </div>
            ) : (
              <>
                <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
                  <ul className="divide-y divide-border">
                    {lines.map((item) => {
                      const highlighted = item.id === highlightedId;
                      const soldOut = item.availability === "Sold Out";
                      return (
                        <li key={item.id} className={cn("flex gap-4 px-5 py-5 transition-colors", highlighted && "bg-sand/60")}>
                          <Link
                            href={`/products/${item.handle}`}
                            onClick={close}
                            className="relative aspect-[4/5] w-[76px] shrink-0 overflow-hidden bg-sand"
                          >
                            {item.image && (
                              <StoreImage
                                src={item.image.url}
                                alt={item.image.alt || item.title}
                                fill
                                className={cn("img-fashion", soldOut && "opacity-50")}
                                sizes="80px"
                              />
                            )}
                          </Link>
                          <div className="flex min-w-0 flex-1 flex-col gap-1">
                            {highlighted && (
                              <span className="text-[10px] uppercase tracking-[0.2em] text-success">Added to bag</span>
                            )}
                            <div className="flex items-start justify-between gap-3">
                              <Link
                                href={`/products/${item.handle}`}
                                onClick={close}
                                className="line-clamp-2 text-[11px] uppercase leading-snug tracking-[0.14em] hover:text-terracotta"
                              >
                                {item.title}
                              </Link>
                              <div className="shrink-0 text-right text-[12px]">
                                <p className="font-semibold">{formatPrice(item.price * item.quantity)}</p>
                                {item.compareAtPrice && item.compareAtPrice > item.price && (
                                  <p className="text-[11px] text-muted line-through">
                                    {formatPrice(item.compareAtPrice * item.quantity)}
                                  </p>
                                )}
                              </div>
                            </div>
                            <p className="text-[11.5px] text-muted">Size {item.size}</p>
                            {item.set && <p className="text-[11px] text-terracotta">Demo · {item.set.label}</p>}
                            {soldOut && <p className="text-[11.5px] text-terracotta">This size is sold out</p>}
                            <div className="mt-auto flex items-center justify-between gap-3 pt-3">
                              {soldOut ? (
                                <span />
                              ) : (
                                <QtyStepper
                                  small
                                  value={item.quantity}
                                  max={MAX_QUANTITY}
                                  onChange={(q) => updateQuantity(item.id, q)}
                                />
                              )}
                              <button
                                type="button"
                                aria-label={`Remove ${item.title}, size ${item.size}`}
                                onClick={() => removeItem(item.id)}
                                className={textAction}
                              >
                                Remove
                              </button>
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                  <PairItWith items={picks} onNavigate={close} />
                  <GiftWrapCard />
                </div>

                <div className="shrink-0 space-y-3 border-t border-border bg-ivory px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4">
                  <div className="flex items-baseline justify-between">
                    <span className="text-[11px] uppercase tracking-[0.2em]">Subtotal</span>
                    <span className="text-[15px] font-semibold">{formatPrice(totals.subtotal)}</span>
                  </div>
                  {totals.savings > 0 && (
                    <div className="flex justify-between text-[12px] text-terracotta">
                      <span>You save</span>
                      <span>{formatPrice(totals.savings)}</span>
                    </div>
                  )}
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="text-[11px] text-muted">Shipping is calculated at checkout.</p>
                    <Link href="/cart" onClick={close} className={cn(textAction, "shrink-0")}>
                      View Bag
                    </Link>
                  </div>
                  {hasDemo && (
                    <p className="flex items-center gap-2 bg-beige/50 px-3 py-2 text-[11.5px] text-charcoal/80">
                      <Info className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} aria-hidden />
                      Demo items can&apos;t be checked out yet.
                    </p>
                  )}
                  {hasSoldOut && <p className="text-[12px] text-terracotta">Remove sold-out items to check out.</p>}
                  {hasSoldOut ? (
                    <button type="button" disabled className={cn(btnPrimary, "h-12 w-full")}>
                      {checkoutLabel}
                    </button>
                  ) : (
                    <Link href="/checkout" onClick={close} className={cn(btnPrimary, "h-12 w-full")}>
                      {checkoutLabel}
                    </Link>
                  )}
                  <ul className="grid grid-cols-3 gap-2 border-t border-border pt-3.5">
                    {TRUST.map(({ icon: Icon, label }) => (
                      <li key={label} className="flex flex-col items-center gap-1.5 text-center text-[9.5px] uppercase leading-tight tracking-[0.14em] text-charcoal/70">
                        <Icon className="h-[17px] w-[17px]" strokeWidth={1.3} aria-hidden />
                        {label}
                      </li>
                    ))}
                  </ul>
                </div>
              </>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
