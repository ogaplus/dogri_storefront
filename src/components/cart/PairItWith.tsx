"use client";

import Link from "next/link";
import { StoreImage } from "@/components/ui/StoreImage";
import { textAction } from "@/components/commerce/ui";
import { cn } from "@/lib/utils";
import type { ProductCard } from "@/types";
import { useFormatPrice } from "@/lib/use-price";
import { useListingPrice } from "@/lib/use-international";

/** "Pair it with": a swipeable row of real pieces that go with the bag. Sizes are picked on the product page. */
export function PairItWith({ items, onNavigate }: { items: ProductCard[]; onNavigate: () => void }) {
  const formatPrice = useFormatPrice();
  const listingPrice = useListingPrice();
  if (items.length === 0) return null;
  return (
    <section aria-labelledby="pair-it-with" className="border-t border-border pb-6 pt-5">
      <h3 id="pair-it-with" className="px-5 font-serif text-[18px] leading-none tracking-[0.05em]">
        Pair it with
      </h3>
      <ul className="scrollbar-hide mt-4 flex snap-x snap-mandatory scroll-px-5 gap-3 overflow-x-auto px-5 pb-1">
        {items.map((product) => (
          <li key={product.handle} className="w-[116px] shrink-0 snap-start">
            <Link
              href={`/products/${product.handle}`}
              onClick={onNavigate}
              className="group block"
              aria-label={`View ${product.title}`}
            >
              <span className="relative block aspect-[4/5] img-skeleton overflow-hidden bg-sand">
                {product.image && (
                  <StoreImage
                    src={product.image.url}
                    alt=""
                    fill
                    sizes="116px"
                    className="img-fashion transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                )}
              </span>
              <span className="mt-2.5 line-clamp-2 text-[10.5px] uppercase leading-snug tracking-[0.12em] transition-colors group-hover:text-terracotta">
                {product.title}
              </span>
              <span className="mt-1 block text-[11.5px] text-muted">From {formatPrice(listingPrice(product.handle, product.priceFrom))}</span>
              <span className={cn(textAction, "mt-2 inline-block")}>View</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
