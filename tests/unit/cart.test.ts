import { beforeEach, describe, expect, it } from "vitest";
import { calculateCartTotals, cartItemId, MAX_QUANTITY, useCartStore } from "@/store/cart-store";
import type { ProductLine } from "@/types";

const product = { handle: "pink-kurta", title: "Pink Kurta", image: null };
const options = [
  { code: "M", price: 2000, compareAtPrice: 2500, availability: "In Stock" },
  { code: "L", price: 2100, compareAtPrice: null, availability: "In Stock" },
] as never[];
const add = (code: "M" | "L", quantity = 1, giftWrap = false) =>
  useCartStore.getState().addItem({
    product,
    option: (options as { code: string }[]).find((o) => o.code === code) as never,
    quantity,
    allOptions: options,
    giftWrap,
  });
const items = () => useCartStore.getState().items;

beforeEach(() => useCartStore.getState().clearCart());

describe("Bag", () => {
  it("adding the same size again merges the line and caps at 10", () => {
    add("M", 2);
    add("M", 3);
    expect(items()).toHaveLength(1);
    expect(items()[0].quantity).toBe(5);
    const r = add("M", 9);
    expect(r).toEqual({ quantity: MAX_QUANTITY, capped: true });
    expect(items()[0].quantity).toBe(10);
  });

  it("quantity 0 removes the line; quantity is capped", () => {
    add("M");
    useCartStore.getState().updateQuantity(cartItemId("pink-kurta", "M"), 50);
    expect(items()[0].quantity).toBe(10);
    useCartStore.getState().updateQuantity(cartItemId("pink-kurta", "M"), 0);
    expect(items()).toHaveLength(0);
  });

  it("changing size moves the line to the new price and merges with an existing line", () => {
    add("M", 2, true);
    add("L", 1);
    useCartStore.getState().changeSize(cartItemId("pink-kurta", "M"), "L");
    expect(items()).toHaveLength(1);
    expect(items()[0]).toMatchObject({ size: "L", quantity: 3, price: 2100, giftWrap: true });
  });

  it("totals: subtotal, savings vs compare-at price, item count", () => {
    add("M", 2);
    add("L", 1);
    expect(calculateCartTotals(items())).toEqual({ subtotal: 6100, savings: 1000, itemCount: 3 });
  });

  it("price change from the shop shows a notice", () => {
    add("M");
    const line = {
      handle: "pink-kurta",
      title: "Pink Kurta",
      image: null,
      attributes: { category: "kp" },
      options: [{ code: "M", price: 1800, compareAtPrice: 2500, availability: "In Stock" }],
    } as unknown as ProductLine;
    useCartStore.getState().syncLines([line]);
    expect(items()[0].price).toBe(1800);
    expect(items()[0].notice).toBe("Price dropped from ₹2,000/- to ₹1,800/-.");
  });

  it("'no longer available' notice goes away once the product is back", () => {
    add("M");
    useCartStore.getState().syncLines([]);
    expect(items()[0].notice).toBe("This product is no longer available.");
    const back = {
      handle: "pink-kurta",
      title: "Pink Kurta",
      image: null,
      attributes: { category: "kp" },
      options: [{ code: "M", price: 2000, compareAtPrice: 2500, availability: "In Stock" }],
    } as unknown as ProductLine;
    useCartStore.getState().syncLines([back]);
    expect(items()[0].availability).toBe("In Stock");
    expect(items()[0].notice ?? null).toBeNull();
  });
});
