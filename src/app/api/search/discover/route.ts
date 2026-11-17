import { getAllProducts, getCollections } from "@/lib/dogri/catalog";
import { apiError, json } from "@/lib/dogri/api-response";
import { categoryInfo } from "@/lib/set-options";

const MAX_CATEGORIES = 6;
const MAX_COLLECTIONS = 6;

/** "a_line_skd" → "A Line Skd" for category codes the website has no name for. */
function readable(code: string) {
  return code
    .replace(/[_-]+/g, " ")
    .trim()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

/**
 * What the search overlay shows before the shopper types: the catalogue's biggest categories
 * and its collections with their own pictures. Real store data only, never invented.
 */
export async function GET() {
  try {
    const [products, collections] = await Promise.all([getAllProducts(), getCollections()]);

    const counts = new Map<string, number>();
    for (const product of products) {
      const code = product.attributes.category?.trim();
      if (code) counts.set(code, (counts.get(code) ?? 0) + 1);
    }
    const categories = [...counts]
      .map(([value, count]) => ({
        value,
        count,
        label: categoryInfo(value)?.label ?? readable(value),
        href: `/collections/all?category=${encodeURIComponent(value)}`,
      }))
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
      .slice(0, MAX_CATEGORIES);

    const tiles = collections
      .filter((c) => c.image && c.productCount > 0)
      .map((c, index) => ({ c, index }))
      .sort((a, b) => Number(b.c.featured) - Number(a.c.featured) || a.index - b.index)
      .slice(0, MAX_COLLECTIONS)
      .map(({ c }) => ({
        handle: c.handle,
        title: c.title,
        productCount: c.productCount,
        image: c.image,
        href: `/collections/${encodeURIComponent(c.handle)}`,
      }));

    return json({ categories, collections: tiles });
  } catch (error) {
    return apiError("search-discover", error);
  }
}
