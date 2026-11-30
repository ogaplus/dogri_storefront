import type { ProductCard, SizeCode } from "./types";
import { categoryInfo } from "@/lib/set-options";

/** Filters and sorting for collection, "shop all" and search listings, kept in the URL. */
export type ListingSort = "default" | "price-asc" | "price-desc" | "title-asc" | "title-desc";

export const SORT_OPTIONS: { value: ListingSort; label: string }[] = [
  { value: "default", label: "Featured" },
  { value: "price-asc", label: "Price: Low to High" },
  { value: "price-desc", label: "Price: High to Low" },
  { value: "title-asc", label: "Alphabetically, A–Z" },
  { value: "title-desc", label: "Alphabetically, Z–A" },
];

/** Size order for the size filter. */
export const SIZE_CODES: SizeCode[] = ["S", "M", "L", "XL", "2XL"];

/** In-stock sizes per product handle (from the availability endpoint). */
export type SizeIndex = Map<string, SizeCode[]>;

/** Products shown per "page"; Load More shows the next batch. */
export const LISTING_PAGE_SIZE = 24;

export interface ListingFilters {
  category: string[];
  fabric: string[];
  colour: string[];
  /** Products with at least one of these sizes in stock. */
  size: SizeCode[];
  inStock: boolean;
  priceMin: number | null;
  priceMax: number | null;
}

export interface ListingState {
  filters: ListingFilters;
  sort: ListingSort;
  page: number;
}

export interface FacetOption {
  value: string;
  label: string;
  count: number;
}

export interface ListingFacets {
  category: FacetOption[];
  fabric: FacetOption[];
  colour: FacetOption[];
  /** One entry per size code, with the number of products that have it in stock. */
  size: FacetOption[];
  priceMin: number;
  priceMax: number;
}

type Params = Record<string, string | string[] | undefined>;

function list(value: string | string[] | undefined): string[] {
  const values = Array.isArray(value) ? value : value ? [value] : [];
  return [...new Set(values.map((v) => v.trim()).filter(Boolean))].slice(0, 20);
}

function number(value: string | string[] | undefined): number | null {
  const raw = Array.isArray(value) ? value[0] : value;
  if (!raw) return null;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed >= 0 ? Math.floor(parsed) : null;
}

export function parseListingParams(params: Params): ListingState {
  const sortRaw = Array.isArray(params.sort) ? params.sort[0] : params.sort;
  const sort = SORT_OPTIONS.some((o) => o.value === sortRaw)
    ? (sortRaw as ListingSort)
    : "default";
  return {
    filters: {
      category: list(params.category),
      fabric: list(params.fabric),
      colour: list(params.colour),
      size: list(params.size).filter((code) => /^[A-Z0-9]{1,6}$/.test(code)),
      inStock: (Array.isArray(params.stock) ? params.stock[0] : params.stock) === "1",
      priceMin: number(params.min),
      priceMax: number(params.max),
    },
    sort,
    page: Math.min(Math.max(number(params.page) ?? 1, 1), 100),
  };
}

export function listingToSearchParams(state: ListingState): URLSearchParams {
  const params = new URLSearchParams();
  for (const value of state.filters.category) params.append("category", value);
  for (const value of state.filters.fabric) params.append("fabric", value);
  for (const value of state.filters.colour) params.append("colour", value);
  for (const value of state.filters.size) params.append("size", value);
  if (state.filters.inStock) params.set("stock", "1");
  if (state.filters.priceMin !== null) params.set("min", String(state.filters.priceMin));
  if (state.filters.priceMax !== null) params.set("max", String(state.filters.priceMax));
  if (state.sort !== "default") params.set("sort", state.sort);
  if (state.page > 1) params.set("page", String(state.page));
  return params;
}

export function activeFilterCount(filters: ListingFilters): number {
  return (
    filters.category.length +
    filters.fabric.length +
    filters.colour.length +
    filters.size.length +
    (filters.inStock ? 1 : 0) +
    (filters.priceMin !== null || filters.priceMax !== null ? 1 : 0)
  );
}

/**
 * Comparison key for attribute values: case, spaces and punctuation are ignored, so
 * "Blue/green", "BLUE GREEN" and "c.green" / "C GREEN" each count as one option.
 */
export const attributeKey = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
const key = attributeKey;

function matches(selected: string[], value: string | null): boolean {
  if (selected.length === 0) return true;
  if (!value) return false;
  return selected.some((s) => key(s) === key(value));
}

export function applyListing(
  products: ProductCard[],
  state: Pick<ListingState, "filters" | "sort">,
  sizes?: SizeIndex
): ProductCard[] {
  const { filters, sort } = state;
  const hasSize = (p: ProductCard) =>
    filters.size.length === 0 ||
    (sizes?.get(p.handle) ?? []).some((code) => filters.size.includes(code.split("/")[0]));
  const filtered = products.filter(
    (p) =>
      hasSize(p) &&
      matches(filters.category, p.attributes.category) &&
      matches(filters.fabric, p.attributes.fabric) &&
      matches(filters.colour, p.attributes.colour) &&
      (!filters.inStock || p.availability === "In Stock") &&
      (filters.priceMin === null || p.priceFrom >= filters.priceMin) &&
      (filters.priceMax === null || p.priceFrom <= filters.priceMax)
  );

  const byTitle = (a: ProductCard, b: ProductCard) =>
    a.title.localeCompare(b.title, "en", { sensitivity: "base" });
  switch (sort) {
    case "price-asc":
      return filtered.sort((a, b) => a.priceFrom - b.priceFrom);
    case "price-desc":
      return filtered.sort((a, b) => b.priceFrom - a.priceFrom);
    case "title-asc":
      return filtered.sort(byTitle);
    case "title-desc":
      return filtered.sort((a, b) => byTitle(b, a));
    default:
      // CMS merchandising order, with sold-out products moved to the end (stable sort).
      return filtered.sort(
        (a, b) =>
          Number(a.availability === "Sold Out") - Number(b.availability === "Sold Out")
      );
  }
}

function facet(
  products: ProductCard[],
  pick: (p: ProductCard) => string | null,
  label: (value: string) => string = attributeLabel
): FacetOption[] {
  const counts = new Map<string, FacetOption>();
  for (const product of products) {
    const value = pick(product)?.trim();
    if (!value) continue;
    const existing = counts.get(key(value));
    if (existing) existing.count += 1;
    else counts.set(key(value), { value, label: label(value), count: 1 });
  }
  return [...counts.values()].sort((a, b) => a.label.localeCompare(b.label));
}

/** Filter options for a listing, built from every product in it (before filtering). */
/** Base sizes in stock (a set combination "M/no-dupatta" counts as M), known sizes first. */
function sizeFacet(products: ProductCard[], sizes: SizeIndex) {
  const base = (code: string) => code.split("/")[0];
  const all = new Set<string>();
  for (const p of products) for (const code of sizes.get(p.handle) ?? []) all.add(base(code));
  const rank = (code: string) => {
    const i = (SIZE_CODES as string[]).indexOf(code);
    return i < 0 ? (code === "XS" ? -1 : 100) : i;
  };
  return [...all]
    .sort((a, b) => rank(a) - rank(b) || a.localeCompare(b))
    .map((code) => ({
      value: code,
      label: code,
      count: products.filter((p) => (sizes.get(p.handle) ?? []).some((c) => base(c) === code)).length,
    }));
}

export function listingFacets(products: ProductCard[], sizes?: SizeIndex): ListingFacets {
  const prices = products.map((p) => p.priceFrom);
  return {
    category: facet(products, (p) => p.attributes.category, categoryLabel),
    fabric: facet(products, (p) => p.attributes.fabric),
    colour: facet(products, (p) => p.attributes.colour),
    size: sizes ? sizeFacet(products, sizes) : [],
    priceMin: prices.length ? Math.min(...prices) : 0,
    priceMax: prices.length ? Math.max(...prices) : 0,
  };
}

/**
 * Readable label for a raw attribute value from the product master:
 * "a_line_skd" → "A Line SKD", "MUL CHANDERI" → "Mul Chanderi", "kp" → "KP".
 * Words without vowels are treated as codes and kept upper-case.
 */
/** Shopper-facing category name (matching the header menu); unknown codes fall back to attributeLabel. */
export function categoryLabel(value: string): string {
  return categoryInfo(value)?.label ?? attributeLabel(value);
}

export function attributeLabel(value: string): string {
  return value
    .replace(/[_-]+/g, " ")
    .trim()
    .split(/\s+/)
    .map((word) => {
      const lower = word.toLowerCase();
      if (lower.length > 1 && !/[aeiouy]/.test(lower)) return lower.toUpperCase();
      return lower.charAt(0).toUpperCase() + lower.slice(1);
    })
    .join(" ");
}
