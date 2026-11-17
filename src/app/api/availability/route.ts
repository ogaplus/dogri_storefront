import { getAvailability } from "@/lib/dogri/catalog";
import { apiError, handlesParam, json } from "@/lib/dogri/api-response";

/** Live In Stock / Sold Out per size. */
export async function GET(request: Request) {
  const handles = handlesParam(request, 50);
  if (handles.length === 0) return json({ items: [] });
  try {
    return json(await getAvailability(handles));
  } catch (error) {
    return apiError("availability", error);
  }
}
