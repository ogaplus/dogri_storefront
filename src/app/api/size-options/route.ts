import { dogriGet } from "@/lib/dogri/client";
import { apiError, json } from "@/lib/dogri/api-response";
import type { SizeOptionsData } from "@/lib/sizes";

/** Store sizes and set combinations (names, pieces), from Settings → Sizes & sets. */
export async function GET() {
  try {
    const { data } = await dogriGet<SizeOptionsData>("/options", {}, { live: true, revalidate: 120 });
    return json(data);
  } catch (error) {
    return apiError("size-options", error);
  }
}
