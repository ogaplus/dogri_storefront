import "server-only";

import { cache } from "react";
import { DogriApiError, dogriGet, isNotFound } from "./client";
import { categoryLabel } from "./listing";
import type {
  AvailabilityResult,
  BannerPlacement,
  CollectionCard,
  CollectionDetail,
  Navigation,
  PageDetail,
  PageSummary,
  ProductCard,
  ProductDetail,
  PublicBanner,
  PublicImage,
  SizeCode,
  Sitemap,
} from "./types";
import type { ProductLine } from "@/types";
import type { SizeOptionsData } from "@/lib/sizes";
import { DEFAULT_CODES, readSiteCodes, type SiteCode } from "@/lib/site-codes";

/** The Store API returns at most 50 items per page. */
const PAGE_LIMIT = 50;
/** Parallel page requests when walking a long list (the API asks for ~10 at most). */
const PAGE_CONCURRENCY = 5;

function logApiError(scope: string, error: unknown) {
  const detail =
    error instanceof DogriApiError ? `${error.status} ${error.code}` : String(error);
  console.error(`[dogri] ${scope}: ${detail}`);
}

export const getHomepage = cache(async (): Promise<PageDetail | null> => {
  const { data } = await dogriGet<PageDetail | null>("/homepage");
  return data;
});

/** Header and footer menus. A failure renders empty menus instead of breaking every page. */
export interface FooterCard {
  icon: string;
  title: string;
  text: string;
  link: { label: string; href: string } | null;
}

export const getFooterCards = cache(async (): Promise<FooterCard[] | null> => {
  try {
    const { data } = await dogriGet<{ footerCards?: FooterCard[] | null }>("/store", {}, { live: true, revalidate: 60 });
    return Array.isArray(data.footerCards) ? data.footerCards : null;
  } catch {
    return null;
  }
});

export const getSiteCodes = cache(async (): Promise<SiteCode[]> => {
  try {
    const { data } = await dogriGet<{ trackingCodes?: unknown }>("/store", {}, { live: true, revalidate: 60 });
    return readSiteCodes(data.trackingCodes);
  } catch {
    return DEFAULT_CODES;
  }
});

export const getNavigation = cache(async (): Promise<Navigation> => {
  try {
    const { data } = await dogriGet<Navigation>("/navigation");
    return data;
  } catch (error) {
    logApiError("navigation", error);
    return { header: [], footer: [] };
  }
});

/** Banners active right now. Schedules change without a webhook, so keep the cache short. */
export const getBanners = cache(
  async (placement?: BannerPlacement): Promise<PublicBanner[]> => {
    try {
      const { data } = await dogriGet<PublicBanner[]>(
        "/banners",
        { placement },
        { revalidate: 30 }
      );
      return data;
    } catch (error) {
      logApiError("banners", error);
      return [];
    }
  }
);

export const getProduct = cache(
  async (handle: string): Promise<ProductDetail | null> => {
    try {
      const { data } = await dogriGet<ProductDetail>(
        `/products/${encodeURIComponent(handle)}`
      );
      return data;
    } catch (error) {
      if (isNotFound(error)) return null;
      throw error;
    }
  }
);

export const getCollections = cache(async (): Promise<CollectionCard[]> => {
  const { data } = await dogriGet<CollectionCard[]>("/collections", {
    limit: PAGE_LIMIT,
  });
  return data;
});

/** Collection header (title, description, image, SEO); products come from getCollectionProducts. */
export const getCollection = cache(
  async (handle: string): Promise<CollectionDetail | null> => {
    try {
      const { data } = await dogriGet<CollectionDetail>(
        `/collections/${encodeURIComponent(handle)}`,
        { limit: 1 }
      );
      return data;
    } catch (error) {
      if (isNotFound(error)) return null;
      throw error;
    }
  }
);

export const getPages = cache(async (): Promise<PageSummary[]> => {
  const { data } = await dogriGet<PageSummary[]>("/pages");
  return data;
});

/** Every published product, collection and page handle, for sitemap.xml. Live content only. */
export const getSitemap = cache(async (): Promise<Sitemap> => {
  const { data } = await dogriGet<Sitemap>("/sitemap", {}, { live: true });
  return data;
});

export const getPage = cache(async (handle: string): Promise<PageDetail | null> => {
  try {
    const { data } = await dogriGet<PageDetail>(`/pages/${encodeURIComponent(handle)}`);
    return data;
  } catch (error) {
    if (isNotFound(error)) return null;
    throw error;
  }
});

/** Walk every page of a paginated product list, in the CMS merchandising order. */
async function fetchAllPages(
  load: (page: number) => Promise<{ items: ProductCard[]; totalPages: number }>
): Promise<ProductCard[]> {
  const first = await load(1);
  const rest: number[] = [];
  for (let page = 2; page <= first.totalPages; page += 1) rest.push(page);

  const pages: ProductCard[][] = [first.items];
  for (let i = 0; i < rest.length; i += PAGE_CONCURRENCY) {
    const batch = await Promise.all(
      rest.slice(i, i + PAGE_CONCURRENCY).map((page) => load(page))
    );
    pages.push(...batch.map((result) => result.items));
  }
  return pages.flat();
}

/** Every published product. Used for search, "shop all" and filter options. */
export const getAllProducts = cache(async (): Promise<ProductCard[]> =>
  fetchAllPages(async (page) => {
    const { data, meta } = await dogriGet<ProductCard[]>("/products", {
      page,
      limit: PAGE_LIMIT,
    });
    return { items: data, totalPages: meta.pagination?.totalPages ?? 1 };
  })
);

/** Every product in one collection, in the collection's own order. */
export const getCollectionProducts = cache(
  async (handle: string): Promise<ProductCard[]> =>
    fetchAllPages(async (page) => {
      const { data, meta } = await dogriGet<CollectionDetail>(
        `/collections/${encodeURIComponent(handle)}`,
        { page, limit: PAGE_LIMIT }
      );
      return { items: data.products, totalPages: meta.pagination?.totalPages ?? 1 };
    })
);

/** Cards with sizes for the given handles (unknown or unpublished handles are dropped). */
export async function getProductLines(handles: string[]): Promise<ProductLine[]> {
  const unique = [...new Set(handles.filter(Boolean))];
  const details = await Promise.all(unique.map((handle) => getProduct(handle)));
  return details
    .filter((detail): detail is ProductDetail => detail !== null)
    .map((detail) => ({
      handle: detail.handle,
      title: detail.title,
      subtitle: detail.subtitle,
      badges: detail.badges,
      featured: detail.featured,
      attributes: detail.attributes,
      priceFrom: detail.priceFrom,
      compareAtPriceFrom: detail.compareAtPriceFrom,
      currency: detail.currency,
      availability: detail.availability,
      image: detail.image,
      images: detail.images,
      options: detail.options,
    }));
}

/** Live In Stock / Sold Out. Always fresh: availability never sends a webhook. */
export async function getAvailability(handles: string[]): Promise<AvailabilityResult> {
  const unique = [...new Set(handles.filter(Boolean))].slice(0, 50);
  if (unique.length === 0) return { items: [] };
  const { data } = await dogriGet<AvailabilityResult>(
    "/availability",
    { handles: unique.join(",") },
    { revalidate: 15 }
  );
  return data;
}

/**
 * In-stock sizes per product, for the size filter. Uses /availability in batches of 50
 * (the API maximum); cached for a minute like other content.
 */
export async function getInStockSizes(handles: string[]): Promise<Map<string, SizeCode[]>> {
  const unique = [...new Set(handles.filter(Boolean))];
  const batches: string[][] = [];
  for (let i = 0; i < unique.length; i += 50) batches.push(unique.slice(i, i + 50));

  const sizes = new Map<string, SizeCode[]>();
  for (let i = 0; i < batches.length; i += PAGE_CONCURRENCY) {
    const results = await Promise.all(
      batches.slice(i, i + PAGE_CONCURRENCY).map((batch) =>
        dogriGet<AvailabilityResult>("/availability", { handles: batch.join(",") }, { revalidate: 60 })
      )
    );
    for (const { data } of results) {
      for (const item of data.items) {
        sizes.set(
          item.handle,
          item.options.filter((o) => o.availability === "In Stock").map((o) => o.code)
        );
      }
    }
  }
  return sizes;
}

/** Case-insensitive search over title, subtitle and attributes (the API has no search yet). */
export async function searchProducts(query: string): Promise<ProductCard[]> {
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (terms.length === 0) return [];
  const products = await getAllProducts();
  return products.filter((product) => {
    const haystack = [
      product.title,
      product.subtitle,
      product.attributes.category,
      product.attributes.category && categoryLabel(product.attributes.category),
      product.attributes.fabric,
      product.attributes.colour,
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase()
      .replace(/_/g, " ");
    return terms.every((term) => haystack.includes(term));
  });
}

/**
 * First photo of a collection's in-stock products, for menu tiles of collections without an image
 * of their own. Reads only the first page (the same request getCollectionProducts makes first, so
 * the cached response is shared) instead of walking the whole collection.
 */
export const getCollectionCover = cache(async (handle: string): Promise<PublicImage | null> => {
  try {
    const { data } = await dogriGet<CollectionDetail>(
      `/collections/${encodeURIComponent(handle)}`,
      { page: 1, limit: PAGE_LIMIT }
    );
    const photo =
      data.products.find((p) => p.availability === "In Stock" && p.image) ??
      data.products.find((p) => p.image);
    return photo?.image ?? null;
  } catch (error) {
    logApiError(`collection cover ${handle}`, error);
    return null;
  }
});

export async function getSizeOptions(): Promise<SizeOptionsData> {
  const { data } = await dogriGet<SizeOptionsData>("/options", {}, { live: true, revalidate: 120 });
  return data;
}
