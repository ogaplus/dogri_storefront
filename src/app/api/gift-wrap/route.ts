import { dogriGet } from "@/lib/dogri/client";
import { apiError, json } from "@/lib/dogri/api-response";
import type { GiftWrapInfo } from "@/lib/gift-wrap";

/** The store's gift wrap offer (on/off, options and prices), from Store → Settings → Gift wrap. */
export async function GET() {
  try {
    const { data } = await dogriGet<{ giftWrap?: GiftWrapInfo }>("/store", {}, { live: true, revalidate: 60 });
    return json(data.giftWrap ?? { available: false, title: "", description: "", price: 0, allowMessage: false, options: [] });
  } catch (error) {
    return apiError("gift-wrap", error);
  }
}
