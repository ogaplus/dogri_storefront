import { getAllProducts } from "@/lib/dogri/catalog";
import { apiError, json } from "@/lib/dogri/api-response";
import { isHandle } from "@/lib/dogri/links";

function handleList(value: string | null, max: number): string[] {
  return (value ?? "")
    .split(",")
    .map((h) => h.trim())
    .filter(isHandle)
    .slice(0, max);
}

/**
 * In-stock products the shopper might add next, never ones already in the bag.
 *
 * `exclude`  handles to leave out (the bag).
 * `related`  handles the picks should go with: products in the same category come first.
 * `limit`    how many to return (default 4, at most 8).
 *
 * Within each group: featured first, then the CMS order. Real catalogue data only.
 */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const exclude = new Set(handleList(params.get("exclude"), 50));
  const related = new Set(handleList(params.get("related"), 50));
  const limit = Math.min(Math.max(Math.floor(Number(params.get("limit"))) || 4, 1), 8);
  try {
    const all = await getAllProducts();
    const categories = new Set(
      all
        .filter((p) => related.has(p.handle) && p.attributes.category)
        .map((p) => p.attributes.category)
    );
    const rank = (p: (typeof all)[number]) =>
      (categories.has(p.attributes.category) ? 0 : 2) + (p.featured ? 0 : 1);
    const pool = all
      .map((product, index) => ({ product, index }))
      .filter(({ product: p }) => p.availability === "In Stock" && !exclude.has(p.handle));
    pool.sort((a, b) => rank(a.product) - rank(b.product) || a.index - b.index);
    return json({ items: pool.slice(0, limit).map(({ product }) => product) });
  } catch (error) {
    return apiError("recommended", error);
  }
}
