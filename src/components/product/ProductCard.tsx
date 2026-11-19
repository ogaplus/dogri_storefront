"use client";

import Link from "next/link";
import { Check, Heart, Plus, X } from "lucide-react";
import { useRef, useState } from "react";
import { motion } from "motion/react";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import { StoreImage } from "@/components/ui/StoreImage";
import { cn, discountPercent } from "@/lib/utils";
import { flyToBag } from "@/lib/fly-to-bag";
import { useCartStore } from "@/store/cart-store";
import { useIsWishlisted, useWishlistStore } from "@/store/wishlist-store";
import { useReadyToShip } from "@/components/providers/ReadyToShip";
import { ProductBadges } from "@/components/product/ProductBadges";
import type { ProductCard as ProductCardData, ProductLine, ProductOption } from "@/types";
import { useFormatPrice } from "@/lib/use-price";

/**
 * Product tile in the calm editorial style: 4:5 photo, square tags, centred tracked title on one
 * line, then the price. "Quick Shop" slides up over the photo on hover (desktop) or after the
 * "+" button (touch): pick a size (required), then "Add to bag", and the photo flies into the bag.
 */
export function ProductCard({ product }: { product: ProductCardData }) {
  const formatPrice = useFormatPrice();
  const [options, setOptions] = useState<ProductOption[] | null>(
    "options" in product ? (product as ProductLine).options : null
  );
  const [sizesOpen, setSizesOpen] = useState(false);
  const [error, setError] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const [needSize, setNeedSize] = useState(false);
  const [added, setAdded] = useState(false);
  const loading = useRef(false);
  const photoRef = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const addItem = useCartStore((s) => s.addItem);
  const toggleWishlist = useWishlistStore((s) => s.toggleItem);
  const isWishlisted = useIsWishlisted(product.handle);
  const discount = discountPercent(product.priceFrom, product.compareAtPriceFrom);
  const soldOut = product.availability === "Sold Out";
  const href = `/products/${product.handle}`;
  const readyToShip = useReadyToShip(product.handle) && product.availability === "In Stock";

  // Cards carry no sizes: load them the first time the shopper shows interest.
  const loadSizes = async () => {
    if (options || loading.current) return;
    loading.current = true;
    try {
      const res = await fetch(`/api/products/lines?handles=${product.handle}`);
      if (!res.ok) throw new Error(String(res.status));
      const body = (await res.json()) as { items: ProductLine[] };
      setOptions(body.items[0]?.options ?? []);
      setError(false);
    } catch {
      setError(true);
    } finally {
      loading.current = false;
    }
  };

  const chosen = options?.find((o) => o.code === picked && o.availability === "In Stock") ?? null;

  const add = () => {
    if (!chosen) {
      setNeedSize(true);
      return;
    }
    addItem({ product, option: chosen, quantity: 1 });
    void flyToBag(photoRef.current, product.image?.url);
    setAdded(true);
    window.setTimeout(() => {
      setAdded(false);
      setSizesOpen(false);
      setPicked(null);
    }, 1400);
  };

  return (
    <article
      className="group relative flex flex-col"
      onPointerEnter={(e) => {
        if (e.pointerType === "mouse") void loadSizes();
      }}
      onFocus={() => void loadSizes()}
    >
      <div ref={photoRef} className="relative aspect-[4/5] img-skeleton overflow-hidden bg-sand">
        <Link href={href} className="relative block h-full w-full" aria-hidden tabIndex={-1}>
          {product.image && (
            <StoreImage
              src={product.image.url}
              alt={product.image.alt || product.title}
              fill
              sizes="(max-width: 767px) 65vw, (max-width: 1535px) 40vw, 25vw"
              className="img-fashion transition-transform duration-[900ms] ease-out group-hover:scale-[1.03]"
            />
          )}
        </Link>

        <ProductBadges
          handle={product.handle}
          badges={product.badges}
          discount={discount}
          soldOut={soldOut}
          readyToShip={readyToShip}
        />

        <button
          type="button"
          aria-label={isWishlisted ? "Remove from wishlist" : "Add to wishlist"}
          aria-pressed={isWishlisted}
          onClick={() => toggleWishlist(product)}
          className="absolute right-2 top-2 z-10 grid h-8 w-8 place-items-center bg-ivory/90 transition-[background-color,transform] hover:bg-ivory active:scale-90"
        >
          <Heart
            key={isWishlisted ? "on" : "off"}
            className={cn("h-[15px] w-[15px] transition-colors", isWishlisted ? "heart-pop fill-terracotta text-terracotta" : "text-charcoal")}
            strokeWidth={1.6}
          />
        </button>

        {!soldOut && (
          <>
            {/* Quick Shop: slides up on hover (desktop) or after "+" (touch). */}
            <div
              className={cn(
                "absolute inset-x-2.5 bottom-2.5 z-10 bg-ivory p-2.5 transition-all duration-300 ease-out",
                sizesOpen
                  ? "translate-y-0 opacity-100"
                  : "pointer-events-none translate-y-2 opacity-0 [@media(hover:hover)]:group-hover:pointer-events-auto [@media(hover:hover)]:group-hover:translate-y-0 [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:group-focus-within:pointer-events-auto [@media(hover:hover)]:group-focus-within:translate-y-0 [@media(hover:hover)]:group-focus-within:opacity-100"
              )}
            >
              {sizesOpen && (
                <button
                  type="button"
                  aria-label="Close sizes"
                  onClick={() => setSizesOpen(false)}
                  className="absolute right-1 top-1 grid h-6 w-6 place-items-center text-charcoal/70 hover:text-charcoal [@media(hover:hover)]:hidden"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
              {options === null && !error && (
                <p className="py-2 text-center text-[10px] uppercase tracking-[0.18em] text-muted">Loading sizes…</p>
              )}
              {error && (
                <button
                  type="button"
                  onClick={() => void loadSizes()}
                  className="w-full py-2 text-[10px] uppercase tracking-[0.18em] underline underline-offset-4"
                >
                  Couldn&apos;t load sizes — retry
                </button>
              )}
              {options?.length === 0 && (
                <p className="py-2 text-center text-[10px] uppercase tracking-[0.18em] text-muted">No sizes available</p>
              )}
              {options && options.length > 0 && (
                <>
                  <p
                    className={cn(
                      "mb-2 text-center text-[9.5px] uppercase tracking-[0.2em]",
                      needSize ? "font-bold text-terracotta" : "text-charcoal/75"
                    )}
                  >
                    {needSize ? "Select a size first" : chosen ? `Quick shop · Size ${chosen.code}` : "Quick shop · Select size"}
                  </p>
                  <motion.div
                    className="flex flex-wrap justify-center gap-1"
                    animate={needSize && !reduce ? { x: [0, -6, 6, -4, 4, 0] } : { x: 0 }}
                    transition={{ duration: 0.4 }}
                    onAnimationComplete={() => needSize && window.setTimeout(() => setNeedSize(false), 1200)}
                    role="radiogroup"
                    aria-label="Size"
                  >
                    {options.map((option) => {
                      const unavailable = option.availability === "Sold Out";
                      const on = chosen?.code === option.code;
                      return (
                        <button
                          key={option.code}
                          type="button"
                          role="radio"
                          aria-checked={on}
                          disabled={unavailable}
                          onClick={() => {
                            setPicked(option.code);
                            setNeedSize(false);
                          }}
                          aria-label={`Size ${option.code}${unavailable ? " (sold out)" : ""}`}
                          className={cn(
                            "h-7 min-w-8 border px-2 text-[11px] transition-colors",
                            unavailable
                              ? "cursor-not-allowed border-border/70 text-charcoal/35 line-through"
                              : on
                                ? "border-terracotta bg-terracotta text-white"
                                : needSize
                                  ? "border-terracotta bg-white hover:bg-terracotta hover:text-white"
                                  : "border-border bg-white hover:border-charcoal"
                          )}
                        >
                          {option.code}
                        </button>
                      );
                    })}
                  </motion.div>
                  <button
                    type="button"
                    onClick={add}
                    disabled={added}
                    className={cn(
                      "mt-2.5 flex h-9 w-full items-center justify-center gap-2 text-[10.5px] font-bold uppercase tracking-[0.18em] text-white transition-colors",
                      added
                        ? "bg-success"
                        : chosen
                          ? "badge-fx bg-terracotta-dark shadow-[0_10px_20px_-10px_rgba(122,26,21,0.9)] ring-1 ring-inset ring-gold/45"
                          : "bg-terracotta hover:bg-terracotta-dark"
                    )}
                  >
                    {added && <Check className="h-3.5 w-3.5" />}
                    {added ? "Added to bag" : "Add to bag"}
                  </button>
                </>
              )}
            </div>

            {/* Touch devices: open the sizes */}
            <button
              type="button"
              aria-label={sizesOpen ? "Close sizes" : `Quick add ${product.title}`}
              aria-expanded={sizesOpen}
              onClick={() => {
                setSizesOpen((open) => !open);
                void loadSizes();
              }}
              className={cn(
                "absolute bottom-2 right-2 z-20 grid h-8 w-8 place-items-center bg-terracotta text-white transition-opacity [@media(hover:hover)]:hidden",
                sizesOpen && "pointer-events-none opacity-0"
              )}
            >
              <Plus className="h-4 w-4" strokeWidth={1.6} />
            </button>
          </>
        )}
      </div>

      <Link href={href} className="block px-1 pb-1.5 pt-2.5 text-center leading-[1.4]">
        <span
          className="block truncate text-[10px] font-normal uppercase tracking-[0.12em] transition-colors duration-200 group-hover:text-terracotta sm:text-[11px] sm:tracking-[0.2em]"
          title={product.title}
        >
          {product.title}
        </span>
        <span className="mt-1.5 flex items-baseline justify-center gap-1.5 sm:gap-2">
          <span className="text-[10px] uppercase tracking-[0.16em] text-muted sm:text-[11px]">From</span>
          <span className="text-[14px] font-bold tracking-[0.02em] sm:text-[16px]">{formatPrice(product.priceFrom)}</span>
          {discount > 0 && product.compareAtPriceFrom && (
            <span className="text-[12px] text-muted line-through sm:text-[13px]">{formatPrice(product.compareAtPriceFrom)}</span>
          )}
        </span>
      </Link>
    </article>
  );
}
