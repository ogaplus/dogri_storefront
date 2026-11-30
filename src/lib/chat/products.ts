import "server-only";

import {
  getAllProducts,
  getAvailability,
  getInStockSizes,
  getProduct,
} from "@/lib/dogri/catalog";
import { isHandle } from "@/lib/dogri/links";
import type { ProductCard, ProductDetail, SizeCode } from "@/lib/dogri/types";
import type { ProductFilters } from "./intents";
import { SIZE_CODES } from "./intents";
import { htmlToText } from "./content";
import { CHAT_LIMITS, type ChatProductCard } from "./types";

/** Text a customer's words are matched against. Internal category codes are left out. */
function haystack(product: ProductCard): string {
  return [product.title, product.subtitle, product.attributes.fabric, product.attributes.colour]
    .filter(Boolean)
    .join(" ")
    .toLowerCase()
    .replace(/_/g, " ");
}

function sizeOrder(sizes: string[]): string[] {
  return [...sizes].sort((a, b) => (SIZE_CODES as readonly string[]).indexOf(a) - (SIZE_CODES as readonly string[]).indexOf(b));
}

export interface FoundProducts {
  items: ProductCard[];
  /** How many matched before the display limit. */
  total: number;
  /** Filters we had to drop to find anything: "fabric", "colour", "size", "price" or "words". */
  relaxed: string[];
  /** The customer's words that matched nothing (when "words" was dropped). */
  droppedTerms: string[];
  /** Filters that were applied to the result. */
  applied: ProductFilters;
}

interface SearchOptions {
  limit?: number;
}

function matches(product: ProductCard, filters: ProductFilters): boolean {
  const text = haystack(product);
  for (const group of filters.groups) {
    if (!group.anyOf.some((needle) => text.includes(needle))) return false;
  }
  for (const term of filters.terms) {
    if (!text.includes(term)) return false;
  }
  if (filters.maxPrice !== null && product.priceFrom > filters.maxPrice) return false;
  if (filters.minPrice !== null && product.priceFrom < filters.minPrice) return false;
  if (filters.badge && !product.badges.includes(filters.badge)) return false;
  if (filters.onSale && !(product.compareAtPriceFrom && product.compareAtPriceFrom > product.priceFrom)) return false;
  return true;
}

async function withSizes(products: ProductCard[], sizes: string[]): Promise<ProductCard[]> {
  if (sizes.length === 0) return products;
  // One availability call per 50 products; looking at the first 150 matches is plenty.
  const pool = products.slice(0, 150);
  const inStock = await getInStockSizes(pool.map((p) => p.handle));
  return pool.filter((p) => sizes.some((size) => inStock.get(p.handle)?.includes(size as SizeCode)));
}

/**
 * Products for a customer's request. If nothing matches, filters are dropped one at a time
 * (extra words, fabric, colour, size, price) and the report says which, so the answer stays
 * honest about what it could not match. The garment type is never dropped.
 */
export async function findProducts(filters: ProductFilters, options: SearchOptions = {}): Promise<FoundProducts> {
  const limit = options.limit ?? CHAT_LIMITS.cards;
  const all = await getAllProducts();

  const steps: { label: string; apply: (f: ProductFilters) => ProductFilters; active: (f: ProductFilters) => boolean }[] = [
    {
      label: "words",
      apply: (f) => ({ ...f, terms: [] }),
      active: (f) => f.terms.length > 0,
    },
    {
      label: "fabric",
      apply: (f) => ({ ...f, groups: f.groups.filter((g) => g.kind !== "fabric") }),
      active: (f) => f.groups.some((g) => g.kind === "fabric"),
    },
    {
      label: "colour",
      apply: (f) => ({ ...f, groups: f.groups.filter((g) => g.kind !== "colour") }),
      active: (f) => f.groups.some((g) => g.kind === "colour"),
    },
    { label: "size", apply: (f) => ({ ...f, sizes: [] }), active: (f) => f.sizes.length > 0 },
    {
      label: "price",
      apply: (f) => ({ ...f, maxPrice: null, minPrice: null }),
      active: (f) => f.maxPrice !== null || f.minPrice !== null,
    },
  ];

  const run = async (f: ProductFilters) => withSizes(all.filter((p) => matches(p, f)), f.sizes);

  let current = filters;
  const relaxed: string[] = [];
  let found = await run(current);
  for (const step of steps) {
    if (found.length > 0) break;
    if (!step.active(current)) continue;
    current = step.apply(current);
    if (step.label) relaxed.push(step.label);
    found = await run(current);
  }

  // In-stock first, then by price when asked, otherwise the store's own order.
  const ranked = [...found].sort((a, b) => {
    const stock = Number(b.availability === "In Stock") - Number(a.availability === "In Stock");
    if (stock !== 0) return stock;
    if (current.sort === "cheapest") return a.priceFrom - b.priceFrom;
    if (current.sort === "priciest") return b.priceFrom - a.priceFrom;
    return 0;
  });

  const droppedTerms = relaxed.includes("words") ? filters.terms : [];
  return { items: ranked.slice(0, limit), total: ranked.length, relaxed, droppedTerms, applied: current };
}

/** Product cards for the chat, with live in-stock sizes. */
export async function toChatCards(products: ProductCard[]): Promise<ChatProductCard[]> {
  const list = products.slice(0, CHAT_LIMITS.cards);
  let sizesByHandle = new Map<string, string[]>();
  try {
    const { items } = await getAvailability(list.map((p) => p.handle));
    sizesByHandle = new Map(
      items.map((item) => [
        item.handle,
        sizeOrder(item.options.filter((o) => o.availability === "In Stock").map((o) => o.code)),
      ])
    );
  } catch {
    // Cards still work without live sizes.
  }
  return list.map((product) => ({
    handle: product.handle,
    title: product.title,
    price: product.priceFrom,
    compareAt:
      product.compareAtPriceFrom && product.compareAtPriceFrom > product.priceFrom ? product.compareAtPriceFrom : null,
    image: product.image ? { url: product.image.url, alt: product.image.alt || product.title } : null,
    inStock: sizesByHandle.has(product.handle)
      ? (sizesByHandle.get(product.handle)?.length ?? 0) > 0
      : product.availability === "In Stock",
    sizes: sizesByHandle.get(product.handle) ?? [],
  }));
}

export interface ProductFacts {
  handle: string;
  title: string;
  subtitle: string;
  fabric: string | null;
  colour: string | null;
  priceFrom: number;
  options: { size: string; price: number; compareAt: number | null; inStock: boolean }[];
  inStock: boolean;
  hasSizeChart: boolean;
  highlights: string[];
  description: string;
  shipping: string;
  card: ChatProductCard;
}

/** One product with per-size price and live stock, or null when the handle is unknown. */
export async function getProductFacts(handle: string): Promise<ProductFacts | null> {
  if (!isHandle(handle)) return null;
  const detail: ProductDetail | null = await getProduct(handle);
  if (!detail) return null;

  let live = new Map<string, boolean>();
  try {
    const { items } = await getAvailability([handle]);
    live = new Map((items[0]?.options ?? []).map((o) => [o.code, o.availability === "In Stock"]));
  } catch {
    // Fall back to the cached product data below.
  }

  const options = [...detail.options]
    .sort((a, b) => (SIZE_CODES as readonly string[]).indexOf(a.code) - (SIZE_CODES as readonly string[]).indexOf(b.code))
    .map((o) => ({
      size: o.code,
      price: o.price,
      compareAt: o.compareAtPrice && o.compareAtPrice > o.price ? o.compareAtPrice : null,
      inStock: live.has(o.code) ? live.get(o.code) === true : o.availability === "In Stock",
    }));
  const inStockSizes = options.filter((o) => o.inStock).map((o) => o.size);

  const shipping =
    detail.shipping.mode === "free"
      ? "Ships free."
      : detail.shipping.mode === "own"
        ? "Has its own shipping charge, shown at checkout."
        : "Shipping depends on the delivery state and is shown at checkout.";

  return {
    handle: detail.handle,
    title: detail.title,
    subtitle: detail.subtitle,
    fabric: detail.attributes.fabric,
    colour: detail.attributes.colour,
    priceFrom: detail.priceFrom,
    options,
    inStock: inStockSizes.length > 0,
    hasSizeChart: detail.sizeChart !== null,
    highlights: detail.highlights.slice(0, 6),
    description: htmlToText(detail.description.html).slice(0, 700),
    shipping,
    card: {
      handle: detail.handle,
      title: detail.title,
      price: detail.priceFrom,
      compareAt:
        detail.compareAtPriceFrom && detail.compareAtPriceFrom > detail.priceFrom ? detail.compareAtPriceFrom : null,
      image: detail.image ? { url: detail.image.url, alt: detail.image.alt || detail.title } : null,
      inStock: inStockSizes.length > 0,
      sizes: inStockSizes,
    },
  };
}

/** The product handle in a storefront path like /products/<handle>, if any. */
export function productHandleFromPath(path: string | undefined): string | null {
  const match = path?.match(/^\/products\/([a-z0-9]+(?:-[a-z0-9]+)*)\/?$/);
  return match && isHandle(match[1]) ? match[1] : null;
}
