import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { feedGroupId, feedItemId } from "@/lib/dogri/feed/ids";
import type { OrderDetail } from "@/types/account";

const line = { handle: "pink-suit", title: "Pink Suit", size: "M", price: 3895, quantity: 2 };
type Pushed = { event?: string; ecommerce: Record<string, unknown> & { items: Record<string, unknown>[] }; meta: { content_ids: string[] } };

let layer: Pushed[];
const events = () => layer.filter((entry) => entry.event);

function openPage(storage: Record<string, string> = {}) {
  layer = [];
  vi.stubGlobal("window", {
    dataLayer: layer,
    localStorage: {
      getItem: (key: string) => storage[key] ?? null,
      setItem: (key: string, value: string) => {
        storage[key] = value;
      },
    },
  });
}

const order = (over: Partial<OrderDetail> = {}) =>
  ({
    number: "DGR-00100",
    total: 7790,
    shippingAmount: 0,
    taxAmount: 371,
    couponCode: "",
    customerName: "Private Name",
    customerPhone: "9999999999",
    shippingAddress: { line1: "Private Street" },
    items: [{ title: "Pink Suit", handle: "pink-suit", size: "M", unitPrice: 3895, quantity: 2, lineTotal: 7790 }],
    ...over,
  }) as unknown as OrderDetail;

beforeEach(() => {
  vi.resetModules();
  openPage();
});
afterEach(() => vi.unstubAllGlobals());

describe("tracking events", () => {
  it("uses the same ids as the feeds", async () => {
    const { trackViewItem } = await import("@/lib/tracking");
    trackViewItem(line);
    await vi.waitFor(() => expect(events()).toHaveLength(1));
    const [event] = events();
    expect(event.event).toBe("view_item");
    expect(event.ecommerce.items[0].item_id).toBe(feedItemId("pink-suit", "M"));
    expect(event.ecommerce.items[0].item_group_id).toBe(feedGroupId("pink-suit"));
    expect(event.meta.content_ids).toEqual([feedItemId("pink-suit", "M")]);
    expect(event.ecommerce.value).toBe(7790);
    expect(layer[0]).toEqual({ ecommerce: null, meta: null });
  });

  it("points a part of a set to the size that is in the feed", async () => {
    const { trackAddToCart } = await import("@/lib/tracking");
    trackAddToCart({ ...line, size: "M/top-only", options: [{ code: "M" }, { code: "M/top-only" }] });
    trackAddToCart({ ...line, size: "M/top-only", options: [{ code: "M/top-only" }] });
    await vi.waitFor(() => expect(events()).toHaveLength(2));
    expect(events().map((e) => e.meta.content_ids[0])).toEqual([
      feedItemId("pink-suit", "M"),
      feedItemId("pink-suit", "M/top-only"),
    ]);
  });

  it("sends an order once and without personal details", async () => {
    const { trackPurchase } = await import("@/lib/tracking");
    trackPurchase(order());
    trackPurchase(order());
    trackPurchase(order({ number: "DGR-00101" }));
    await vi.waitFor(() => expect(events()).toHaveLength(2));
    expect(events().map((e) => e.ecommerce.transaction_id)).toEqual(["DGR-00100", "DGR-00101"]);
    expect(events()[0].ecommerce).toMatchObject({ currency: "INR", value: 7790, tax: 371, shipping: 0 });
    expect(JSON.stringify(layer)).not.toMatch(/Private|9999999999/);
  });

  it("stays silent when nothing was added and never throws", async () => {
    const { trackAddToCart, trackPurchase, trackViewItem } = await import("@/lib/tracking");
    trackAddToCart({ ...line, quantity: 0 });
    vi.stubGlobal("crypto", {});
    expect(() => trackViewItem({ ...line, handle: "other" })).not.toThrow();
    expect(() => trackPurchase(undefined as unknown as OrderDetail)).not.toThrow();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(events()).toHaveLength(0);
    vi.unstubAllGlobals();
    expect(() => trackViewItem(line)).not.toThrow();
  });
});
