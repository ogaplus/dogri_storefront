import { dogriGet } from "@/lib/dogri/client";
import { apiError } from "@/lib/dogri/api-response";
import type { GiftWrapInfo } from "@/lib/gift-wrap";

export const dynamic = "force-static";
export const revalidate = 60;

/** The store's gift wrap offer (on/off, options and prices), from Store → Settings → Gift wrap. */
export async function GET() {
  try {
    const { data } = await dogriGet<{ giftWrap?: GiftWrapInfo }>("/store", {}, { live: true, revalidate: 60 });
    return Response.json(data.giftWrap ?? { available: false, title: "", description: "", price: 0, allowMessage: false, options: [] });
  } catch (error) {
    return apiError("gift-wrap", error);
  }
}
