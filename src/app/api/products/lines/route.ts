import { getProductLines } from "@/lib/dogri/catalog";
import { apiError, handlesParam, json } from "@/lib/dogri/api-response";

/** Cards with sizes for cart, wishlist, quick add and recently viewed. */
export async function GET(request: Request) {
  const handles = handlesParam(request, 24);
  if (handles.length === 0) return json({ items: [] });
  try {
    return json({ items: await getProductLines(handles) });
  } catch (error) {
    return apiError("product lines", error);
  }
}
