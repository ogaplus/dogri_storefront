"use client";

import { BagLineControls } from "@/components/cart/BagSizeSelect";
import { sizeLabel } from "@/lib/sizes";
import Link from "next/link";
import { AlertCircle, Heart, ShoppingBag } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { EmptyPanel, PageHeading, SectionHeading, textAction } from "@/components/commerce/ui";
import { OrderSummary } from "@/components/cart/OrderSummary";
import { GiftWrapLineToggle } from "@/components/cart/GiftWrapPrompt";
import { ProductCard } from "@/components/product/ProductCard";
import { StoreImage } from "@/components/ui/StoreImage";
import { fetchCards, useProductLines } from "@/lib/dogri/use-product-lines";
import { cn } from "@/lib/utils";
import { useCartStore } from "@/store/cart-store";
import { useWishlistStore } from "@/store/wishlist-store";
import type { ProductCard as ProductCardData } from "@/types";
import { useHydrated } from "@/lib/use-hydrated";
import { useFormatPrice } from "@/lib/use-price";
import { useCartTotals, useListingPrice } from "@/lib/use-international";

export default function CartPage() {
  const formatPrice = useFormatPrice();
  const listingPrice = useListingPrice();
  const items = useCartStore((s) => s.items);
  const storeReady = useCartStore((s) => s.hydrated);
  // Browser storage loads before hydration: wait for both so the first render matches the server.
  const hydrated = useHydrated() && storeReady;
  const removeItem = useCartStore((s) => s.removeItem);
  const syncLines = useCartStore((s) => s.syncLines);
  const dismissNotices = useCartStore((s) => s.dismissNotices);
  const addWish = useWishlistStore((s) => s.addItem);
  const [recommended, setRecommended] = useState<ProductCardData[]>([]);

  // Refresh prices and stock: the bag may have been filled days ago.
  const handles = useMemo(() => (hydrated ? items.map((i) => i.handle) : []), [hydrated, items]);
  const { lines, ready } = useProductLines(handles);
  useEffect(() => {
    if (ready) syncLines(lines);
  }, [ready, lines, syncLines]);

  const handleKey = [...new Set(handles)].sort().join(",");
  useEffect(() => {
    if (!hydrated) return;
    const controller = new AbortController();
    const q = encodeURIComponent(handleKey);
    const general = `/api/products/recommended?exclude=${q}`;
    fetchCards(handleKey ? `/api/products/recommended?related=${q}&exclude=${q}&limit=8` : general, controller.signal)
      .then((cards) => (cards.length || !handleKey ? cards : fetchCards(general, controller.signal)))
      .then(setRecommended)
      .catch(() => {
        // Recommendations are optional.
      });
    return () => controller.abort();
  }, [hydrated, handleKey]);

  const totals = useCartTotals(items);
  const hasSoldOut = items.some((item) => item.availability === "Sold Out");
  const notices = items.filter((item) => item.notice);

  const saveForLater = (id: string) => {
    const item = items.find((i) => i.id === id);
    if (!item) return;
    addWish({
      handle: item.handle,
      title: item.title,
      image: item.image,
      priceFrom: item.price,
      compareAtPriceFrom: item.compareAtPrice,
    });
    removeItem(id);
  };

  const inBag = new Set(handles);
  const youMayLike = recommended.filter((p) => !inBag.has(p.handle)).slice(0, 8);
  const youMayLikeRow = youMayLike.length > 0 && (
    <section aria-labelledby="you-may-like" className="mt-10 border-t border-border pt-8">
      <h2 id="you-may-like" className="mb-6 font-serif text-[22px] tracking-[0.05em] md:text-[24px]">
        You May Like
      </h2>
      <div className="grid grid-cols-2 gap-x-1 gap-y-7 md:grid-cols-3 md:gap-x-1.5 xl:grid-cols-4">
        {youMayLike.map((p) => (
          <ProductCard key={p.handle} product={p} />
        ))}
      </div>
    </section>
  );

  const recommendations = recommended.length > 0 && (
    <section className="mt-16 border-t border-border pt-12 md:mt-20">
      <SectionHeading className="mb-8 md:mb-10">Recommended for You</SectionHeading>
      <div className="grid grid-cols-2 gap-x-1 gap-y-7 md:gap-x-1.5 lg:grid-cols-4">
        {recommended.map((p) => (
          <ProductCard key={p.handle} product={p} />
        ))}
      </div>
    </section>
  );

  if (!hydrated) {
    return (
      <div className="container-premium py-16">
        <p className="text-center text-[13px] text-muted">Loading your bag…</p>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="container-premium py-10">
        <EmptyPanel
          icon={<ShoppingBag className="h-9 w-9" strokeWidth={1.2} />}
          title="Your bag is empty"
          text="Discover kurta sets, anarkalis and co-ords, and fill your bag with pieces you love."
          href="/collections/all"
          label="Continue Shopping"
        />
        {recommendations}
      </div>
    );
  }

  return (
    <div className="container-premium py-8 md:py-12">
      <PageHeading title="Your Bag">
        {totals.itemCount} {totals.itemCount === 1 ? "item" : "items"}
      </PageHeading>

      {notices.length > 0 && (
        <div className="mb-6 flex gap-3 border border-terracotta/30 bg-terracotta/5 p-4" role="status">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-terracotta" strokeWidth={1.5} aria-hidden />
          <div className="flex-1 text-[13px]">
            <p className="mb-1 font-bold">Some items in your bag have changed</p>
            <ul className="space-y-0.5">
              {notices.map((item) => (
                <li key={item.id}>
                  {item.title} (Size {sizeLabel(item.size)}{item.set ? `, ${item.set.label}` : ""}): {item.notice}
                </li>
              ))}
            </ul>
          </div>
          <button type="button" onClick={dismissNotices} className={cn(textAction, "self-start")}>
            Got it
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-10 lg:grid-cols-[1fr_360px] lg:gap-14">
        <div>
          <ul className="divide-y divide-border border-y border-border">
            {items.map((item) => {
              const soldOut = item.availability === "Sold Out";
              const shownPrice = listingPrice(item.handle, item.price);
              const onSale = shownPrice === item.price && item.compareAtPrice !== null && item.compareAtPrice > item.price;
              return (
                <li key={item.id} className="flex gap-4 py-6 md:gap-6">
                  <Link
                    href={`/products/${item.handle}`}
                    className="relative aspect-[4/5] w-24 shrink-0 img-skeleton overflow-hidden bg-sand md:w-28"
                  >
                    {item.image && (
                      <StoreImage
                        src={item.image.url}
                        alt={item.image.alt || item.title}
                        fill
                        className={cn("img-fashion", soldOut && "opacity-50")}
                        sizes="112px"
                      />
                    )}
                    {soldOut && (
                      <span className="absolute inset-x-0 bottom-0 bg-charcoal/85 py-1 text-center text-[10px] font-semibold uppercase tracking-[0.16em] text-ivory">
                        Sold out
                      </span>
                    )}
                  </Link>
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <div className="flex justify-between gap-3">
                      <Link
                        href={`/products/${item.handle}`}
                        className="line-clamp-2 text-[11.5px] uppercase leading-snug tracking-[0.14em] hover:text-terracotta"
                      >
                        {item.title}
                      </Link>
                      <p className="shrink-0 text-[13px] font-semibold">{formatPrice(shownPrice * item.quantity)}</p>
                    </div>
                    <p className="text-[12px] text-muted">
                      {formatPrice(shownPrice)} each
                      {onSale && <span className="ml-2 line-through">{formatPrice(item.compareAtPrice!)}</span>}
                    </p>
                    <BagLineControls item={item} soldOut={soldOut} className="mt-2.5" />
                    <GiftWrapLineToggle item={item} className="mt-2" />
                    {item.set && <p className="text-[11px] text-muted">{item.set.label}</p>}
                    {soldOut && <p className="text-[12px] text-terracotta">This size is sold out — pick another size above</p>}
                    <div className="mt-auto flex flex-wrap items-center justify-end gap-x-5 gap-y-3 pt-3">
                      <div className="flex items-center gap-5">
                        <button
                          type="button"
                          onClick={() => saveForLater(item.id)}
                          className={cn(textAction, "inline-flex items-center gap-1.5")}
                        >
                          <Heart className="h-3.5 w-3.5" strokeWidth={1.5} /> Save for later
                        </button>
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
                  </div>
                </li>
              );
            })}
          </ul>
          <Link href="/collections/all" className={cn(textAction, "mt-6 inline-block")}>
            Continue shopping
          </Link>
          {youMayLikeRow}
        </div>

        <OrderSummary totals={totals} items={items} checkoutDisabled={hasSoldOut} />
      </div>
    </div>
  );
}
