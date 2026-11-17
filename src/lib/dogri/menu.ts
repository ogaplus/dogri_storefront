import { COLOUR_FAMILIES, colourFamily } from "./colour";
import { collectionHandleOf, type NavEntry, type NavLink, type NavTile } from "./links";
import {
  attributeKey,
  attributeLabel,
  categoryLabel,
  listingToSearchParams,
  type ListingFilters,
} from "./listing";
import type { CollectionCard, ProductCard, PublicImage } from "./types";

/**
 * Menu and listing helpers built from the live catalogue (no invented content). Pure functions:
 * the layout and the collection page fetch the data (cached) and pass it in.
 */

const NO_FILTERS: ListingFilters = {
  category: [],
  fabric: [],
  colour: [],
  size: [],
  inStock: false,
  priceMin: null,
  priceMax: null,
};

type AttributeFilter = "category" | "fabric" | "colour";

/** A listing URL with one attribute filter applied, in the same query format the filters use. */
export function filterHref(path: string, key: AttributeFilter, value: string): string {
  const query = listingToSearchParams({
    filters: { ...NO_FILTERS, [key]: [value] },
    sort: "default",
    page: 1,
  }).toString();
  return query ? `${path}?${query}` : path;
}

/** First in-stock product photo (any product photo if nothing is in stock). */
export function firstPhoto(products: ProductCard[]): PublicImage | null {
  const photo =
    products.find((p) => p.availability === "In Stock" && p.image) ??
    products.find((p) => p.image);
  return photo?.image ?? null;
}

/* ------------------------------------------------------------ collection photo tiles */

const TILE_LIMIT = 4;
/** Candidates whose photo is looked up; a few spare ones cover collections without any photo. */
const TILE_CANDIDATES = 6;

/**
 * Add up to four photo tiles to each menu that opens a panel: the collections its links point to
 * (the menu's children first, then the top item itself), each with the collection's own image or,
 * failing that, its first in-stock product photo. Menus with no such collection stay text only.
 */
export async function withCollectionTiles(
  entries: NavEntry[],
  collections: CollectionCard[],
  coverOf: (handle: string) => Promise<PublicImage | null>
): Promise<NavEntry[]> {
  const byHandle = new Map(collections.map((c) => [c.handle, c]));
  return Promise.all(
    entries.map(async (entry) => {
      if (entry.columns.length === 0) return entry;

      const seen = new Set<string>();
      const candidates: { collection: CollectionCard; title: string; href: string }[] = [];
      const add = (label: string, href: string | null) => {
        const collection = byHandle.get(collectionHandleOf(href) ?? "");
        if (!collection || !href || seen.has(collection.handle)) return;
        seen.add(collection.handle);
        // "All Kurta Sets" (a column's own link) reads better as the collection's name.
        candidates.push({
          collection,
          title: /^all\s/i.test(label) ? collection.title : label,
          href,
        });
      };
      for (const column of entry.columns) for (const link of column.links) add(link.label, link.href);
      add(entry.label, entry.href);

      const resolved = await Promise.all(
        candidates.slice(0, TILE_CANDIDATES).map(async ({ collection, title, href }) => {
          const image = collection.image ?? (await coverOf(collection.handle));
          return image
            ? ({ title, href, imageUrl: image.url, imageAlt: image.alt || title } satisfies NavTile)
            : null;
        })
      );
      const tiles = resolved.filter((tile): tile is NavTile => tile !== null).slice(0, TILE_LIMIT);
      return tiles.length ? { ...entry, tiles } : entry;
    })
  );
}

/* ------------------------------------------------------------ "Shop by" menu */

const SHOP_BY_LIMIT = 8;
const SHOP_ALL = "/collections/all";

interface Counted {
  value: string;
  label: string;
  count: number;
}

/** The most common values of an attribute among in-stock products, most products first. */
function topValues(
  products: ProductCard[],
  pick: (product: ProductCard) => string | null,
  labelOf: (value: string) => string
): Counted[] {
  const counts = new Map<string, Counted>();
  for (const product of products) {
    if (product.availability !== "In Stock") continue;
    const value = pick(product)?.trim();
    const id = value ? attributeKey(value) : "";
    if (!value || !id) continue;
    const existing = counts.get(id);
    if (existing) existing.count += 1;
    else counts.set(id, { value, label: labelOf(value), count: 1 });
  }
  return [...counts.values()]
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
    .slice(0, SHOP_BY_LIMIT);
}

const swatchOf = (colour: string): string | null => {
  const id = colourFamily(colour);
  return COLOUR_FAMILIES.find((family) => family.id === id)?.hex ?? null;
};

/**
 * The website's own "Shop by" menu: category, fabric and colour columns from the catalogue, each
 * link opening "Shop All" with that filter. Only values with an in-stock product; null when the
 * catalogue gives nothing to list.
 */
export function buildShopByEntry(products: ProductCard[]): NavEntry | null {
  const link = (key: AttributeFilter, option: Counted): NavLink => ({
    label: option.label,
    href: filterHref(SHOP_ALL, key, option.value),
  });

  const categories = topValues(products, (p) => p.attributes.category, categoryLabel);
  const fabrics = topValues(products, (p) => p.attributes.fabric, attributeLabel);
  const colours = topValues(products, (p) => p.attributes.colour, attributeLabel);

  const columns: NavEntry["columns"] = [];
  if (categories.length) {
    columns.push({
      title: "Category",
      links: [
        ...categories.map((option) => link("category", option)),
        { label: "Shop All", href: SHOP_ALL },
      ],
    });
  }
  if (fabrics.length) {
    columns.push({ title: "Fabric", links: fabrics.map((option) => link("fabric", option)) });
  }
  if (colours.length) {
    columns.push({
      title: "Colour",
      links: colours.map((option) => ({ ...link("colour", option), swatch: swatchOf(option.value) })),
    });
  }
  if (columns.length === 0) return null;
  return { label: "Shop by", href: null, columns, added: true };
}

/** Put the website's menu just before "Sale", or at the end when there is no Sale menu. */
export function insertShopBy(entries: NavEntry[], shopBy: NavEntry | null): NavEntry[] {
  if (!shopBy || entries.some((entry) => /^shop\s*by$/i.test(entry.label.trim()))) return entries;
  const sale = entries.findIndex((entry) => /\bsale\b/i.test(entry.label));
  if (sale === -1) return [...entries, shopBy];
  return [...entries.slice(0, sale), shopBy, ...entries.slice(sale)];
}

/* ------------------------------------------------------------ listing sub-category strip */

export interface CategoryTile {
  /** Raw category code, as the category filter takes it. */
  value: string;
  label: string;
  count: number;
  image: { url: string; alt: string };
}

/**
 * One photo tile per category present in a listing's products (most products first), photo = the
 * category's first in-stock product. A single category gives nothing to choose, so it returns [].
 */
export function categoryTiles(products: ProductCard[]): CategoryTile[] {
  const groups = new Map<string, { value: string; products: ProductCard[] }>();
  for (const product of products) {
    const value = product.attributes.category?.trim();
    const id = value ? attributeKey(value) : "";
    if (!value || !id) continue;
    const group = groups.get(id);
    if (group) group.products.push(product);
    else groups.set(id, { value, products: [product] });
  }

  const tiles: CategoryTile[] = [];
  for (const { value, products: group } of groups.values()) {
    const image = firstPhoto(group);
    if (!image) continue;
    const label = categoryLabel(value);
    tiles.push({ value, label, count: group.length, image: { url: image.url, alt: image.alt || label } });
  }
  if (tiles.length < 2) return [];
  return tiles.sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}
