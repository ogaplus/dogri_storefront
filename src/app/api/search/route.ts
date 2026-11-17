import { searchProducts } from "@/lib/dogri/catalog";
import { apiError, json } from "@/lib/dogri/api-response";

/** Search suggestions for the search overlay. */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const q = (params.get("q") ?? "").slice(0, 80);
  const limit = Math.min(Math.max(Number(params.get("limit")) || 6, 1), 24);
  if (!q.trim()) return json({ items: [], total: 0 });
  try {
    const results = await searchProducts(q);
    return json({ items: results.slice(0, limit), total: results.length });
  } catch (error) {
    return apiError("search", error);
  }
}
