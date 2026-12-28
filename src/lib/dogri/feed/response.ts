import "server-only";

import { getSizeOptions } from "@/lib/dogri/catalog";
import { buildProductFeed, type FeedChannel } from "@/lib/dogri/feed/build";
import { getFeedProducts } from "@/lib/dogri/feed/source";

function unavailable(): Response {
  return new Response("Product feed is temporarily unavailable", {
    status: 503,
    headers: { "cache-control": "no-store", "retry-after": "600" },
  });
}

export async function productFeedResponse(channel: FeedChannel): Promise<Response> {
  try {
    const [products, sizeOptions] = await Promise.all([
      getFeedProducts(),
      getSizeOptions().catch(() => null),
    ]);
    const { xml, items } = buildProductFeed(products, channel, sizeOptions);
    if (items === 0) {
      console.error(`[dogri] ${channel} feed: no items to send`);
      return unavailable();
    }
    return new Response(xml, {
      headers: {
        "content-type": "application/xml; charset=utf-8",
        "cache-control": "public, max-age=0, s-maxage=600",
      },
    });
  } catch (error) {
    console.error(`[dogri] ${channel} feed: ${String(error)}`);
    return unavailable();
  }
}
