"use client";

import Link from "next/link";
import { StoreImage } from "@/components/ui/StoreImage";
import type { ChatProductCard } from "@/lib/chat/types";
import { useFormatPrice } from "@/lib/use-price";
import { useListingPrice } from "@/lib/use-international";

/** A product the bot found: photo, price and the sizes in stock, linking to its page. */
export function ProductMiniCard({ product, onNavigate }: { product: ChatProductCard; onNavigate: () => void }) {
  const formatPrice = useFormatPrice();
  const listingPrice = useListingPrice();
  return (
    <li>
      <Link
        href={`/products/${product.handle}`}
        onClick={onNavigate}
        className="flex gap-3 p-2.5 transition-colors hover:bg-sand/60"
      >
        <span className="relative h-[72px] w-14 shrink-0 img-skeleton overflow-hidden bg-sand">
          {product.image && (
            <StoreImage
              src={product.image.url}
              alt={product.image.alt || product.title}
              fill
              sizes="56px"
              className="img-fashion"
            />
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 text-[13px] leading-snug text-charcoal">{product.title}</span>
          <span className="mt-1 flex flex-wrap items-baseline gap-x-2 text-[13px]">
            <span className="font-bold text-terracotta">{formatPrice(listingPrice(product.handle, product.price))}</span>
            {product.compareAt && <s className="text-[12px] text-muted">{formatPrice(product.compareAt)}</s>}
          </span>
          <span className="mt-0.5 block text-[11px] tracking-wide text-muted">
            {product.inStock
              ? product.sizes.length > 0
                ? `In stock: ${product.sizes.join(" · ")}`
                : "In stock"
              : "Sold out right now"}
          </span>
        </span>
      </Link>
    </li>
  );
}
