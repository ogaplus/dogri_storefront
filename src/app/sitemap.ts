import type { MetadataRoute } from "next";
import { getAllProducts, getCollections, getPages, getSitemap } from "@/lib/dogri/catalog";
import { absoluteUrl, isPrivatePreview } from "@/lib/site";
import type { ProductCard } from "@/lib/dogri/types";

/** Rebuilt at most once an hour; a Studio publish also refreshes the cached API data. */
export const revalidate = 3600;

/**
 * sitemap.xml: home, Shop all, every published collection, product and page, with each
 * product's main photo. Search engines find new products from here without waiting for links.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (isPrivatePreview()) return [];

  const [map, products] = await Promise.all([
    getSitemap().catch(() => null),
    getAllProducts().catch(() => [] as ProductCard[]),
  ]);
  const lastModified = map?.updatedAt ? new Date(map.updatedAt) : new Date();

  // If the sitemap endpoint is down, fall back to the regular lists.
  const productHandles = map?.products.map((p) => p.handle) ?? products.map((p) => p.handle);
  const collectionHandles =
    map?.collections.map((c) => c.handle) ??
    (await getCollections().catch(() => [])).map((c) => c.handle);
  const pageHandles =
    map?.pages.map((p) => p.handle) ?? (await getPages().catch(() => [])).map((p) => p.handle);

  const photo = new Map(products.map((p) => [p.handle, p.image?.url]));

  return [
    { url: absoluteUrl("/"), lastModified, changeFrequency: "daily", priority: 1 },
    { url: absoluteUrl("/collections/all"), lastModified, changeFrequency: "daily", priority: 0.9 },
    ...collectionHandles
      .filter((handle) => handle !== "all")
      .map((handle) => ({
        url: absoluteUrl(`/collections/${handle}`),
        lastModified,
        changeFrequency: "weekly" as const,
        priority: 0.8,
      })),
    ...productHandles.map((handle) => {
      const image = photo.get(handle);
      return {
        url: absoluteUrl(`/products/${handle}`),
        lastModified,
        changeFrequency: "weekly" as const,
        priority: 0.7,
        ...(image ? { images: [image] } : {}),
      };
    }),
    ...pageHandles.map((handle) => ({
      url: absoluteUrl(`/pages/${handle}`),
      lastModified,
      changeFrequency: "monthly" as const,
      priority: 0.4,
    })),
  ];
}
