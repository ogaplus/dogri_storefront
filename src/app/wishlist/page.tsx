"use client";

import Link from "next/link";
import { Heart } from "lucide-react";
import { useState } from "react";
import { EmptyPanel, PageHeading, btnPrimary } from "@/components/commerce/ui";
import { StoreImage } from "@/components/ui/StoreImage";
import { useProductLines } from "@/lib/dogri/use-product-lines";
import { cn } from "@/lib/utils";
import { cartItemId, useCartStore } from "@/store/cart-store";
import { useWishlistStore } from "@/store/wishlist-store";
import { useUIStore } from "@/store/ui-store";
import type { SizeCode } from "@/types";
import { useHydrated } from "@/lib/use-hydrated";
import { useFormatPrice } from "@/lib/use-price";
import { useListingPrice } from "@/lib/use-international";
import { SuggestedProducts } from "@/components/product/SuggestedProducts";

export default function WishlistPage() {
  const formatPrice = useFormatPrice();
  const listingPrice = useListingPrice();
  const items = useWishlistStore((s) => s.items);
  const removeItem = useWishlistStore((s) => s.removeItem);
  const storeReady = useWishlistStore((s) => s.hydrated);
  // Browser storage loads before hydration: wait for both so the first render matches the server.
  const hydrated = useHydrated() && storeReady;
  const addItem = useCartStore((s) => s.addItem);
  const openCartDrawer = useUIStore((s) => s.openCartDrawer);
  const [sizePick, setSizePick] = useState<Record<string, SizeCode>>({});
  const { lines, loading } = useProductLines(hydrated ? items.map((i) => i.handle) : []);

  if (!hydrated) {
    return (
      <div className="container-premium py-16">
        <p className="text-center text-[13px] text-muted">Loading wishlist…</p>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="container-premium py-10">
        <EmptyPanel
          icon={<Heart className="h-9 w-9" strokeWidth={1.2} />}
          title="Your wishlist is empty"
          text="Tap the heart on any piece you love and it will wait for you here."
          href="/collections/all"
          label="Discover the collection"
        >
          <SuggestedProducts title="Pieces to fall for" />
        </EmptyPanel>
      </div>
    );
  }

  return (
    <div className="container-premium py-8 md:py-12">
      <PageHeading title="Wishlist">
        {items.length} {items.length === 1 ? "item" : "items"}
      </PageHeading>

      <div className="grid grid-cols-2 gap-x-1 gap-y-9 md:gap-x-1.5 lg:grid-cols-4">
        {items.map((item) => {
          const line = lines.find((l) => l.handle === item.handle);
          const available = line?.options.filter((o) => o.availability === "In Stock") ?? [];
          const selected = available.find((o) => o.code === sizePick[item.handle]) ?? null;
          const unavailable = !loading && (!line || available.length === 0);

          return (
            <article key={item.handle} className="flex flex-col">
              <div className="relative aspect-[4/5] img-skeleton overflow-hidden bg-sand">
                <Link href={`/products/${item.handle}`} aria-label={item.title} className="relative block h-full w-full">
                  {(line?.image ?? item.image) && (
                    <StoreImage
                      src={(line?.image ?? item.image)!.url}
                      alt={item.title}
                      fill
                      className={cn("img-fashion", unavailable && "opacity-60")}
                      sizes="(max-width: 767px) 50vw, 25vw"
                    />
                  )}
                </Link>
                <button
                  type="button"
                  aria-label="Remove from wishlist"
                  onClick={() => removeItem(item.handle)}
                  className="absolute right-2 top-2 grid h-8 w-8 place-items-center bg-ivory/90 transition-colors hover:bg-ivory"
                >
                  <Heart className="h-[15px] w-[15px] fill-terracotta text-terracotta" strokeWidth={1.6} />
                </button>
              </div>
              <Link
                href={`/products/${item.handle}`}
                className="block px-1 pb-1 pt-2.5 text-center leading-[1.4]"
              >
                <span
                  className="block truncate text-[10px] uppercase tracking-[0.2em] hover:text-terracotta sm:text-[11px]"
                  title={line?.title ?? item.title}
                >
                  {line?.title ?? item.title}
                </span>
                <span className="mt-1 block text-[11px] font-semibold sm:text-[12px]">
                  {formatPrice(listingPrice(item.handle, selected?.price ?? line?.priceFrom ?? item.price))}
                </span>
              </Link>

              {unavailable ? (
                <p className="mt-2 text-center text-[11px] uppercase tracking-[0.18em] text-terracotta">
                  {line ? "Sold out" : "No longer available"}
                </p>
              ) : (
                <>
                  <div className="mt-3 flex flex-wrap justify-center gap-1.5">
                    {line?.options.map((option) => {
                      const soldOut = option.availability === "Sold Out";
                      const on = selected?.code === option.code;
                      return (
                        <button
                          key={option.code}
                          type="button"
                          disabled={soldOut}
                          aria-pressed={on}
                          onClick={() => setSizePick((prev) => ({ ...prev, [item.handle]: option.code }))}
                          className={cn(
                            "h-8 min-w-9 border px-2 text-[11.5px] transition-colors",
                            soldOut
                              ? "cursor-not-allowed border-border/70 text-charcoal/35 line-through"
                              : on
                                ? "border-terracotta bg-terracotta text-white"
                                : "border-border bg-white hover:border-charcoal"
                          )}
                        >
                          {option.code}
                        </button>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    className={cn(btnPrimary, "mt-3 h-10 w-full")}
                    disabled={!line || !selected}
                    onClick={() => {
                      if (!line || !selected) return;
                      addItem({ product: line, option: selected, quantity: 1 });
                      openCartDrawer(cartItemId(line.handle, selected.code));
                      removeItem(item.handle);
                    }}
                  >
                    {selected ? "Move to Bag" : "Select a size"}
                  </button>
                </>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
