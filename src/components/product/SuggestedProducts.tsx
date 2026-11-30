"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ProductCard } from "@/components/product/ProductCard";
import { StoreImage } from "@/components/ui/StoreImage";
import { fetchCards } from "@/lib/dogri/use-product-lines";
import { useFormatPrice } from "@/lib/use-price";
import { useListingPrice } from "@/lib/use-international";
import type { ProductCard as ProductCardData } from "@/types";

/**
 * Real in-stock picks for empty screens (empty wishlist, no search results, empty bag), from
 * /api/products/recommended. Renders nothing until they load, or if the request fails.
 * `compact` is a 2x2 grid of small tiles for the bag drawer.
 */
export function SuggestedProducts({
  title = "You might like",
  limit = 4,
  compact = false,
  onNavigate,
}: {
  title?: string;
  limit?: number;
  compact?: boolean;
  onNavigate?: () => void;
}) {
  const [items, setItems] = useState<ProductCardData[]>([]);
  const formatPrice = useFormatPrice();
  const listingPrice = useListingPrice();

  useEffect(() => {
    const controller = new AbortController();
    fetchCards(`/api/products/recommended?limit=${limit}`, controller.signal)
      .then(setItems)
      .catch(() => {
        // Suggestions are optional.
      });
    return () => controller.abort();
  }, [limit]);

  if (items.length === 0) return null;

  if (compact) {
    return (
      <section className="w-full text-left">
        <h3 className="mb-3 text-center text-[11px] font-bold uppercase tracking-[0.2em] text-charcoal/60">{title}</h3>
        <ul className="grid grid-cols-2 gap-1.5">
          {items.map((p) => (
            <li key={p.handle}>
              <Link href={`/products/${p.handle}`} onClick={onNavigate} className="group block">
                <span className="img-skeleton relative block aspect-[4/5] overflow-hidden bg-sand">
                  {p.image && (
                    <StoreImage
                      src={p.image.url}
                      alt={p.image.alt || p.title}
                      fill
                      sizes="200px"
                      className="img-fashion transition-transform duration-700 group-hover:scale-[1.04]"
                    />
                  )}
                </span>
                <span className="mt-1.5 block truncate text-[10.5px] uppercase tracking-[0.12em] group-hover:text-terracotta">{p.title}</span>
                <span className="block text-[12px] font-bold">{formatPrice(listingPrice(p.handle, p.priceFrom))}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    );
  }

  return (
    <section className="mt-6 border-t border-border pt-10 md:pt-12">
      <h2 className="mb-6 text-center text-[16px] uppercase tracking-[0.14em] md:mb-8 md:text-[18px]">{title}</h2>
      <div className="grid grid-cols-2 gap-x-1 gap-y-7 md:gap-x-1.5 lg:grid-cols-4">
        {items.map((p) => (
          <ProductCard key={p.handle} product={p} />
        ))}
      </div>
    </section>
  );
}
