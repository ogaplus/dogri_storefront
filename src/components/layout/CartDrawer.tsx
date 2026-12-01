"use client";

import { useProductLines } from "@/lib/dogri/use-product-lines";
import { BagLineControls } from "@/components/cart/BagSizeSelect";
import Link from "next/link";
import { RotateCcw, ShieldCheck, ShoppingBag, Truck, X } from "lucide-react";
import { useEffect, useMemo, useRef } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import { PairItWith } from "@/components/cart/PairItWith";
import { GiftWrapLineToggle, GiftWrapSummaryRow } from "@/components/cart/GiftWrapPrompt";
import { usePairItWith } from "@/components/cart/use-pair-it-with";
import { btnPrimary, textAction } from "@/components/commerce/ui";
import { StoreImage } from "@/components/ui/StoreImage";
import { cn, formatPrice as formatInr } from "@/lib/utils";
import { useCartStore } from "@/store/cart-store";
import { useUIStore } from "@/store/ui-store";
import { useFormatPrice, useIsConverted } from "@/lib/use-price";
import { useCartTotals, useListingPrice } from "@/lib/use-international";
import { BootiArt } from "@/components/ui/BootiArt";
import { SuggestedProducts } from "@/components/product/SuggestedProducts";
import { FreeShippingBar } from "@/components/cart/FreeShippingBar";

const TRUST = [
  { icon: RotateCcw, label: "7-day easy returns" },
  { icon: ShieldCheck, label: "Secure checkout" },
  { icon: Truck, label: "Ships worldwide" },
];

/** Mini bag: slides in after "Add to Bag" and from the header bag icon. */
export function CartDrawer() {
  const formatPrice = useFormatPrice();
  const listingPrice = useListingPrice();
  const converted = useIsConverted();
  const open = useUIStore((s) => s.cartDrawerOpen);
  const highlightedId = useUIStore((s) => s.highlightedItemId);
  const close = useUIStore((s) => s.closeCartDrawer);
  const items = useCartStore((s) => s.items);
  const removeItem = useCartStore((s) => s.removeItem);
  const syncLines = useCartStore((s) => s.syncLines);
  // When the bag opens, refresh stock and prices so a sold-out size shows as sold out here too.
  const syncHandles = useMemo(() => (open ? items.map((i) => i.handle) : []), [open, items]);
  const { lines: freshLines, ready: freshReady } = useProductLines(syncHandles);
  useEffect(() => {
    if (open && freshReady) syncLines(freshLines);
  }, [open, freshReady, freshLines, syncLines]);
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
  const totals = useCartTotals(items);
  const hasSoldOut = items.some((item) => item.availability === "Sold Out");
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
            className="absolute inset-y-0 right-0 flex w-full max-w-[480px] flex-col overflow-hidden bg-ivory shadow-[0_30px_80px_-20px_rgba(46,36,34,0.55)] outline-none sm:inset-y-3 sm:right-3 sm:w-[calc(100%-1.5rem)] sm:rounded-[20px] md:inset-y-4 md:right-4 md:max-w-[500px]"
            initial={reduce ? false : { x: "110%" }}
            animate={{ x: 0 }}
            exit={{ x: "110%" }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="flex items-center justify-between border-b border-border px-5 py-4">
              <h2 className="font-serif text-[20px] tracking-[0.05em]">
                Your Bag{totals.itemCount > 0 && <span className="ml-1.5 font-sans text-[13px] text-muted">({totals.itemCount})</span>}
              </h2>
              <div className="flex items-center gap-4">
                {totals.itemCount > 0 && (
                  <Link href="/cart" onClick={close} className={textAction}>
                    View Bag
                  </Link>
                )}
                <button
                  type="button"
                  aria-label="Close"
                  onClick={close}
                  className="p-1 transition-colors hover:text-terracotta"
                >
                  <X className="h-5 w-5" strokeWidth={1.5} />
                </button>
              </div>
            </div>

            {lines.length === 0 ? (
              <div className="flex min-h-0 flex-1 flex-col items-center gap-4 overflow-y-auto px-6 py-8 text-center [&>*]:shrink-0">
                <BootiArt icon={<ShoppingBag className="h-8 w-8" strokeWidth={1.2} />} />
                <p className="text-[20px] tracking-[0.04em]">Your bag is empty</p>
                <p className="-mt-2 max-w-xs text-[13px] leading-relaxed text-muted">
                  Fill it with kurta sets, anarkalis and co-ords you&apos;ll love wearing.
                </p>
                <Link href="/collections/all" onClick={close} className={cn(btnPrimary, "h-11 px-8")}>
                  Start shopping
                </Link>
                <div className="mt-4 w-full border-t border-border pt-6">
                  <SuggestedProducts compact title="Loved right now" onNavigate={close} />
                </div>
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
                            className="relative aspect-[4/5] w-[76px] shrink-0 img-skeleton overflow-hidden bg-sand"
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
                            {soldOut && (
                              <span className="absolute inset-x-0 bottom-0 bg-charcoal/85 py-1 text-center text-[9px] font-semibold uppercase tracking-[0.16em] text-ivory">
                                Sold out
                              </span>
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
                                {soldOut && (
                                  <span className="ml-2 inline-block rounded-sm bg-terracotta px-1.5 py-0.5 align-middle text-[9px] font-bold tracking-[0.12em] text-white">
                                    SOLD OUT
                                  </span>
                                )}
                              </Link>
                              <div className="shrink-0 text-right text-[12px]">
                                <p className="font-semibold">
                                  {formatPrice(listingPrice(item.handle, item.price) * item.quantity)}
                                </p>
                                {listingPrice(item.handle, item.price) === item.price &&
                                  item.compareAtPrice &&
                                  item.compareAtPrice > item.price && (
                                  <p className="text-[11px] text-muted line-through">
                                    {formatPrice(item.compareAtPrice * item.quantity)}
                                  </p>
                                )}
                              </div>
                            </div>
                            <BagLineControls item={item} soldOut={soldOut} className="mt-2" />
                            <GiftWrapLineToggle item={item} className="mt-1.5" />
                            {item.set && <p className="text-[11px] text-muted">{item.set.label}</p>}
                            {soldOut && <p className="text-[11.5px] text-terracotta">This size is sold out — pick another size above</p>}
                            <div className="mt-auto flex items-center justify-end gap-3 pt-3">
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
                </div>

                <div className="shrink-0 space-y-3 border-t border-border bg-ivory px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4">
                  <FreeShippingBar subtotal={totals.subtotal} />
                  <div className="flex items-baseline justify-between">
                    <span className="text-[11px] uppercase tracking-[0.2em]">Subtotal</span>
                    <span className="text-[15px] font-semibold">{formatPrice(totals.subtotal)}</span>
                  </div>
                  {converted && (
                    <p className="text-[11px] leading-snug text-muted">
                      Approximate. You&apos;ll be charged {formatInr(totals.subtotal)} (INR) at checkout.
                    </p>
                  )}
                  {totals.savings > 0 && (
                    <div className="flex justify-between text-[12px] text-terracotta">
                      <span>You save</span>
                      <span>{formatPrice(totals.savings)}</span>
                    </div>
                  )}
                  <dl className="text-[12.5px]">
                    <GiftWrapSummaryRow items={items} />
                  </dl>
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
