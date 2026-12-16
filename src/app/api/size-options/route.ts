import { getSizeOptions } from "@/lib/dogri/catalog";
import { apiError } from "@/lib/dogri/api-response";

export const dynamic = "force-static";
export const revalidate = 120;

/** Store sizes and set combinations (names, pieces), from Settings → Sizes & sets. */
export async function GET() {
  try {
    return Response.json(await getSizeOptions());
  } catch (error) {
    return apiError("size-options", error);
  }
}
