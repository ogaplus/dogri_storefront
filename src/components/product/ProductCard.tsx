"use client";

import Link from "next/link";
import { Check, Heart, Plus, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "motion/react";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import { StoreImage } from "@/components/ui/StoreImage";
import { cn, discountPercent } from "@/lib/utils";
import { splitSize } from "@/lib/sizes";
import { flyToBag } from "@/lib/fly-to-bag";
import { useCartStore } from "@/store/cart-store";
import { useIsWishlisted, useWishlistStore } from "@/store/wishlist-store";
import { useReadyToShip } from "@/components/providers/ReadyToShip";
import { ProductBadges } from "@/components/product/ProductBadges";
import type { ProductCard as ProductCardData, ProductLine, ProductOption, PublicImage } from "@/types";
import { useFormatPrice } from "@/lib/use-price";
import { useListingPrice, useShipsToVisitor } from "@/lib/use-international";

/** Videos never play in a card. */
const isVideo = (url: string) => /\.(mp4|webm|mov|m4v)(\?|#|$)/i.test(url);
/** Hover slideshow: the second photo appears quickly, then each stays this long. */
const FIRST_SLIDE_MS = 450;
const SLIDE_MS = 1500;
/** Photos a card cycles through at most. */
const MAX_SLIDES = 6;
const PHOTO_SIZES = "(max-width: 767px) 65vw, (max-width: 1535px) 40vw, 25vw";

/**
 * Product tile in the calm editorial style: 4:5 photo, square tags, centred tracked title on one
 * line, then the price. "Quick Shop" slides up over the photo on hover (desktop) or after the
 * "+" button (touch): pick a size (required), then "Add to bag", and the photo flies into the bag.
 * With a mouse, hovering also cycles through the product's other photos (loaded with the sizes).
 */
export function ProductCard({
  product,
  sizes = PHOTO_SIZES,
  eager = false,
}: {
  product: ProductCardData;
  sizes?: string;
  eager?: boolean;
}) {
  const formatPrice = useFormatPrice();
  const listingPrice = useListingPrice();
  const shipsToVisitor = useShipsToVisitor();
  const [options, setOptions] = useState<ProductOption[] | null>(
    "options" in product ? (product as ProductLine).options : null
  );
  const [gallery, setGallery] = useState<PublicImage[] | null>(
    "images" in product ? ((product as ProductLine).images ?? null) : null
  );
  const [hovering, setHovering] = useState(false);
  // Extra photos render only after the first hover, so a grid never downloads them up front.
  const [warm, setWarm] = useState(false);
  const [slide, setSlide] = useState(0);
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
      setGallery(body.items[0]?.images ?? []);
      setError(false);
    } catch {
      setError(true);
    } finally {
      loading.current = false;
    }
  };

  // The card photo first, then the rest of the gallery (no videos, no repeats).
  const slides = useMemo(() => {
    const out: PublicImage[] = product.image ? [product.image] : [];
    for (const img of gallery ?? []) {
      if (out.length >= MAX_SLIDES) break;
      if (!isVideo(img.url) && !out.some((o) => o.url === img.url)) out.push(img);
    }
    return out;
  }, [product.image, gallery]);

  useEffect(() => {
    if (!hovering || slides.length < 2) return;
    // Reduced motion: one quiet swap to the second photo, no slideshow.
    if (reduce) {
      setSlide(1);
      return;
    }
    let timer = window.setTimeout(function next() {
      setSlide((i) => (i + 1) % slides.length);
      timer = window.setTimeout(next, SLIDE_MS);
    }, FIRST_SLIDE_MS);
    return () => window.clearTimeout(timer);
  }, [hovering, slides.length, reduce]);

  const slideDots =
    hovering && slides.length > 1 ? (
      <span aria-hidden className="pointer-events-none flex justify-center gap-1">
        {slides.map((img, i) => (
          <span
            key={img.url}
            className={cn(
              "h-[3px] shadow-[0_0_3px_rgba(0,0,0,0.35)] transition-all duration-300",
              i === slide ? "w-5 bg-ivory" : "w-2.5 bg-ivory/55"
            )}
          />
        ))}
      </span>
    ) : null;

  // Quick shop lists only complete-suit sizes that are in stock: no struck-out or set-variant codes.
  const sizeOptions = useMemo(
    () => options?.filter((o) => o.availability === "In Stock" && !splitSize(o.code).set) ?? null,
    [options]
  );
  const chosen = sizeOptions?.find((o) => o.code === picked) ?? null;

  const basePrice = chosen ? chosen.price : product.priceFrom;
  const comparePrice = chosen ? chosen.compareAtPrice : product.compareAtPriceFrom;
  // Outside India a product has one flat price, whatever the size.
  const shownPrice = listingPrice(product.handle, basePrice);
  const showCompare = comparePrice != null && comparePrice > basePrice && shownPrice === basePrice;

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
        if (e.pointerType !== "mouse") return;
        void loadSizes();
        setWarm(true);
        setHovering(true);
      }}
      onPointerLeave={() => {
        setHovering(false);
        setSlide(0);
      }}
      onFocus={() => void loadSizes()}
    >
      <div ref={photoRef} className="relative aspect-[4/5] img-skeleton overflow-hidden bg-sand">
        <Link href={href} className="relative block h-full w-full" aria-hidden tabIndex={-1}>
          <span className="absolute inset-0 transition-transform duration-[900ms] ease-out group-hover:scale-[1.03]">
            {product.image && (
              <StoreImage
                src={product.image.url}
                alt={product.image.alt || product.title}
                fill
                sizes={sizes}
                {...(eager ? { loading: "eager" as const, fetchPriority: "high" as const } : {})}
                className="img-fashion"
              />
            )}
            {/* Other photos stack on top and fade in turn; one still loading stays see-through. */}
            {warm &&
              slides.slice(1).map((img, i) => (
                <StoreImage
                  key={img.url}
                  src={img.url}
                  alt=""
                  fill
                  sizes={sizes}
                  className={cn(
                    "img-fashion transition-opacity duration-500 ease-out",
                    slide === i + 1 ? "opacity-100" : "opacity-0"
                  )}
                />
              ))}
          </span>
        </Link>

        {soldOut && slideDots && <div className="absolute inset-x-0 bottom-3 z-10">{slideDots}</div>}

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
                "absolute inset-x-2 bottom-2 z-10 bg-ivory px-2 pb-2 pt-1.5 transition-all duration-300 ease-out",
                sizesOpen
                  ? "translate-y-0 opacity-100"
                  : "pointer-events-none translate-y-2 opacity-0 [@media(hover:hover)]:group-hover:pointer-events-auto [@media(hover:hover)]:group-hover:translate-y-0 [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:group-focus-within:pointer-events-auto [@media(hover:hover)]:group-focus-within:translate-y-0 [@media(hover:hover)]:group-focus-within:opacity-100"
              )}
            >
              {slideDots && <div className="absolute inset-x-0 -top-4">{slideDots}</div>}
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
              {sizeOptions?.length === 0 && (
                <p className="py-2 text-center text-[10px] uppercase tracking-[0.18em] text-muted">No sizes available</p>
              )}
              {sizeOptions && sizeOptions.length > 0 && (
                <>
                  <p
                    className={cn(
                      "mb-1.5 text-center text-[9px] uppercase tracking-[0.2em]",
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
                    {sizeOptions.map((option) => {
                      const on = chosen?.code === option.code;
                      return (
                        <button
                          key={option.code}
                          type="button"
                          role="radio"
                          aria-checked={on}
                          onClick={() => {
                            setPicked(option.code);
                            setNeedSize(false);
                          }}
                          aria-label={`Size ${option.code}`}
                          className={cn(
                            "h-6 min-w-7 border px-1.5 text-[10.5px] transition-colors",
                            on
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
                      "mt-2 flex h-8 w-full items-center justify-center gap-2 text-[10px] font-bold uppercase tracking-[0.18em] text-white transition-colors",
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
          className="line-clamp-2 min-h-[2.8em] text-[11px] font-normal uppercase tracking-[0.08em] transition-colors duration-200 group-hover:text-terracotta sm:line-clamp-1 sm:min-h-0 sm:tracking-[0.2em]"
          title={product.title}
        >
          {product.title}
        </span>
        {/* Once a size is picked, the price is that size's price (sizes can cost different amounts). */}
        <span className="mt-1.5 flex items-baseline justify-center gap-1.5 sm:gap-2" aria-live="polite">
          {chosen && (
            <span className="text-[10px] uppercase tracking-[0.16em] text-muted sm:text-[11px]">Size {chosen.code}</span>
          )}
          <span className="text-[14px] font-bold tracking-[0.02em] sm:text-[16px]">{formatPrice(shownPrice)}</span>
          {showCompare && (
            <span className="text-[12px] text-muted line-through sm:text-[13px]">{formatPrice(comparePrice!)}</span>
          )}
        </span>
        {!shipsToVisitor(product.handle) && (
          <span className="mt-1 block text-center text-[10px] uppercase tracking-[0.14em] text-terracotta sm:text-[11px]">
            Ships within India only
          </span>
        )}
      </Link>
    </article>
  );
}
