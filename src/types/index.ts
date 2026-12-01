import type {
  Availability,
  ProductCard,
  ProductOption,
  PublicImage,
  SizeCode,
} from "@/lib/dogri/types";

import type { SetChoice } from "@/lib/set-options";

export type {
  Availability,
  ProductCard,
  ProductDetail,
  ProductOption,
  PublicImage,
  SizeCode,
} from "@/lib/dogri/types";

/** A product card plus its sizes, used wherever the browser needs to pick a size. */
export type ProductLine = ProductCard & {
  options: ProductOption[];
  /** Every gallery photo, in gallery order (for the card's hover slideshow). */
  images?: PublicImage[];
};

/**
 * One line in the bag. Prices are display values only: DOGRI prices every order on its
 * server from handle + size + quantity.
 */
export interface CartItem {
  /** `${handle}:${size}` */
  id: string;
  handle: string;
  title: string;
  image: PublicImage | null;
  size: SizeCode;
  quantity: number;
  price: number;
  compareAtPrice: number | null;
  /** Last availability the website saw for this size. */
  availability: Availability;
  /** Set when the latest product data changed this line (price change, sold out). */
  notice?: string | null;
  /**
   * DEMO ONLY: a set combination the Store API can't sell yet (e.g. without dupatta), priced with
   * the sample add-ons in set-options.ts. Such lines stay on this device: they are never sent to
   * the account bag, the quote or an order, and checkout asks for them to be removed.
   */
  set?: { key: string; label: string; choice: SetChoice } | null;
  /** Every size / set of this product as last seen, so the bag can switch size in place. */
  options?: { code: SizeCode; price: number; compareAtPrice: number | null; availability: Availability }[];
  /** The shopper asked for this line to be gift wrapped (product page or bag); checkout wraps it. */
  giftWrap?: boolean;
}

export interface WishlistItem {
  handle: string;
  title: string;
  image: PublicImage | null;
  price: number;
  compareAtPrice: number | null;
  addedAt: string;
}

export interface CartTotals {
  /** Sum of display prices. */
  subtotal: number;
  /** Savings against compare-at ("was") prices. */
  savings: number;
  itemCount: number;
}
