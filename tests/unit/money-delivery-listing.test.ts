import { describe, expect, it } from "vitest";
import { applyMarkups, currencyForCountry, FALLBACK_RATES, formatMoney, saneRate } from "@/lib/currency";
import { categoryInfo, includedPieces, isCompleteSet, setKey, setLabel, setPrice } from "@/lib/set-options";
import { giftWrapEstimate, giftWrapFrom, giftOptionPrice } from "@/lib/gift-wrap";
import { estimateDelivery } from "@/lib/delivery";
import { gstinAddressError, gstinState } from "@/lib/gstin-state";
import {
  activeFilterCount,
  applyListing,
  attributeLabel,
  listingToSearchParams,
  parseListingParams,
} from "@/lib/dogri/listing";
import { discountPercent, formatPrice } from "@/lib/utils";
import { clip, plainText } from "@/lib/site";
import { ratingSummary } from "@/lib/reviews";
import { spreadLookalikes } from "@/lib/spread";
import { collectionHandleOf, isHandle, linkHref } from "@/lib/dogri/links";
import { sizeLabel } from "@/lib/sizes";
import type { ProductCard } from "@/types";

describe("Currency", () => {
  it("adds Studio's markup % to shown rates only where valid", () => {
    const rates = { INR: 1, USD: 0.01, EUR: 0.009 };
    const out = applyMarkups(rates, { USD: 3, INR: 5, EUR: 25, GBP: 2, JPY: "x" });
    expect(out.USD).toBeCloseTo(0.0103, 6);
    expect(out.INR).toBe(1);
    expect(out.EUR).toBe(0.009);
    expect(out).not.toHaveProperty("GBP");
    expect(applyMarkups(rates, null)).toBe(rates);
    // ₹1,200 at 1$ = ₹100 with 3% shows as $12.36; checkout still charges ₹1,200.
    expect(formatMoney(1200, "USD", out)).toBe("$12.36");
  });

  it("visitor currency from country", () => {
    expect(currencyForCountry("IN")).toBe("INR");
    expect(currencyForCountry("de")).toBe("EUR");
    expect(currencyForCountry("us")).toBe("USD");
    expect(currencyForCountry("br")).toBe("USD");
    expect(currencyForCountry(null)).toBe("INR");
  });

  it("broken feed rates fall back; INR always 1", () => {
    expect(saneRate("USD", 0.0108)).toBe(0.0108);
    expect(saneRate("USD", 1.08)).toBe(FALLBACK_RATES.USD);
    expect(saneRate("USD", "x")).toBe(FALLBACK_RATES.USD);
    expect(saneRate("INR", 5)).toBe(1);
  });

  it("formats INR whole and foreign with cents", () => {
    expect(formatMoney(2499, "INR", FALLBACK_RATES)).toBe("₹2,499/-");
    expect(formatMoney(2000, "USD", { USD: 0.012 })).toBe("$24.00");
    expect(formatMoney(2000, "XYZ", {})).toBe("₹2,000/-");
  });
});

describe("Sets (without dupatta / pant)", () => {
  it("price drops by the piece share, rounded to ₹10", () => {
    const info = categoryInfo("SKD");
    expect(setPrice(3000, info, {})).toBe(3000);
    expect(setPrice(3000, info, { dupatta: false })).toBe(2250);
    expect(setPrice(3000, info, { dupatta: false, bottom: false })).toBe(1650);
    expect(isCompleteSet(info, { dupatta: false })).toBe(false);
    expect(setKey(info, { dupatta: false })).toBe("no-dupatta");
    expect(setLabel(info, { bottom: false })).toBe("Without Pant");
    expect(includedPieces(info, { dupatta: false })).toEqual(["Kurta", "Pant"]);
    expect(setPrice(3000, null, { dupatta: false })).toBe(3000);
  });
});

describe("Gift wrap", () => {
  const lines = [
    { quantity: 3, giftWrap: true },
    { quantity: 2, giftWrap: true },
    { quantity: 4, giftWrap: false },
  ];
  const opt = (chargeMode: "per_item" | "per_box" | "per_order", price = 100, boxCapacity: number | null = null) =>
    ({ id: "g", title: "Box", description: "", chargeMode, price, boxCapacity }) as never;

  it("estimates per piece, per box and per order", () => {
    expect(giftWrapEstimate(opt("per_item"), lines)).toEqual({ pieces: 5, units: 5, amount: 500 });
    expect(giftWrapEstimate(opt("per_box", 150, 2), lines)).toEqual({ pieces: 5, units: 3, amount: 450 });
    expect(giftWrapEstimate(opt("per_box", 150, null), lines)).toEqual({ pieces: 5, units: 1, amount: 150 });
    expect(giftWrapEstimate(opt("per_order", 99), lines)).toEqual({ pieces: 5, units: 1, amount: 99 });
    expect(giftWrapEstimate(opt("per_item"), [{ quantity: 2, giftWrap: false }])).toBeNull();
  });

  it("price labels", () => {
    expect(giftOptionPrice(opt("per_box", 150, 3))).toBe("₹150/- per box · up to 3 pieces each");
    expect(giftOptionPrice(opt("per_item", 0))).toBe("Free");
    expect(
      giftWrapFrom({ available: true, title: "", description: "", price: 0, allowMessage: false, options: [opt("per_item", 0), opt("per_box", 150)] })
    ).toBe("Free option available");
  });
});

describe("Delivery estimate", () => {
  const today = new Date(2026, 11, 2);
  it("Jaipur 2–4 days, Rajasthan 3–5, North-East 7–10, rest 4–7; bad PIN → null", () => {
    expect(estimateDelivery("302001", today)).toMatchObject({ area: "Jaipur", minDays: 2, maxDays: 4 });
    expect(estimateDelivery("313001", today)).toMatchObject({ area: "Rajasthan", minDays: 3, maxDays: 5 });
    expect(estimateDelivery("781001", today)).toMatchObject({ minDays: 7, maxDays: 10 });
    expect(estimateDelivery("110001", today)).toMatchObject({ minDays: 4, maxDays: 7 });
    expect(estimateDelivery("012345", today)).toBeNull();
    expect(estimateDelivery("302001", today)?.to.getDate()).toBe(6);
  });
});

describe("GSTIN vs billing address", () => {
  it("state from GSTIN; mismatched state / PIN / country are caught", () => {
    expect(gstinState("08AAPFU0939F1ZV")).toBe("Rajasthan");
    expect(gstinAddressError("08AAPFU0939F1ZV", { state: "Rajasthan", pincode: "302001", country: "IN" })).toBeNull();
    expect(gstinAddressError("08AAPFU0939F1ZV", { state: "Delhi", pincode: "110001" })).toMatch(/registered in Rajasthan/);
    expect(gstinAddressError("08AAPFU0939F1ZV", { state: "Rajasthan", pincode: "110001" })).toMatch(/PIN code 110001/);
    expect(gstinAddressError("08AAPFU0939F1ZV", { country: "US" })).toMatch(/billing address in India/);
    expect(gstinAddressError("30AAPFU0939F1ZV", { state: "Goa", pincode: "403001" })).toBeNull();
  });
});

const card = (handle: string, title: string, priceFrom: number, extra: Partial<ProductCard> = {}) =>
  ({
    handle,
    title,
    priceFrom,
    availability: "In Stock",
    attributes: { category: "skd", fabric: "Cotton", colour: "Pink" },
    ...extra,
  }) as unknown as ProductCard;

describe("Shop listing", () => {
  it("URL params round-trip and bad values are dropped", () => {
    const state = parseListingParams({ category: ["skd", "skd", " kp "], size: ["M", "bad size"], min: "500", max: "-3", page: "999", sort: "price-asc", stock: "1" });
    expect(state.filters).toMatchObject({ category: ["skd", "kp"], size: ["M"], priceMin: 500, priceMax: null, inStock: true });
    expect(state.page).toBe(100);
    expect(listingToSearchParams(state).toString()).toBe("category=skd&category=kp&size=M&stock=1&min=500&sort=price-asc&page=100");
    expect(activeFilterCount(state.filters)).toBe(5);
  });

  it("filters by attributes / price / size and sorts sold-out last", () => {
    const products = [
      card("a", "Alpha", 3000, { availability: "Sold Out" }),
      card("b", "Beta", 1500),
      card("c", "Gamma", 2500, { attributes: { category: "kp", fabric: "Silk", colour: "Blue" } } as never),
    ];
    const sizes = new Map([["b", ["M"]], ["c", ["L/no-dupatta"]]]);
    const base = { category: [], fabric: [], colour: [], size: [], inStock: false, priceMin: null, priceMax: null };
    expect(applyListing(products, { filters: base, sort: "default" }, sizes).map((p) => p.handle)).toEqual(["b", "c", "a"]);
    expect(applyListing(products, { filters: { ...base, fabric: ["silk"] }, sort: "default" }).map((p) => p.handle)).toEqual(["c"]);
    expect(applyListing(products, { filters: { ...base, size: ["L"] }, sort: "default" }, sizes).map((p) => p.handle)).toEqual(["c"]);
    expect(applyListing(products, { filters: { ...base, priceMax: 2500 }, sort: "price-desc" }).map((p) => p.handle)).toEqual(["c", "b"]);
  });

  it("labels", () => {
    expect(attributeLabel("a_line skd")).toBe("A Line SKD");
    expect(sizeLabel("L/no-dupatta")).toBe("L · No dupatta");
  });
});

describe("Small helpers", () => {
  it("price, discount, SEO text", () => {
    expect(formatPrice(12999)).toBe("₹12,999/-");
    expect(discountPercent(1500, 2000)).toBe(25);
    expect(discountPercent(2000, 1500)).toBe(0);
    expect(plainText("<p>Silk &amp; cotton&nbsp;kurta</p>")).toBe("Silk & cotton kurta");
    const long = "Handcrafted pure cotton kurta set with block print detailing, comfortable straight fit, matching pant and a soft mulmul dupatta for everyday festive wear in Jaipur";
    const short = clip(long);
    expect(short.length).toBeLessThanOrEqual(155);
    expect(short.endsWith("…")).toBe(true);
    expect(long.startsWith(short.slice(0, -1))).toBe(true);
    expect(long[short.length - 1]).toBe(" ");
  });

  it("ratings, look-alike spreading, links", () => {
    expect(ratingSummary([{ rating: 5 }, { rating: 4 }, { rating: 4 }] as never)).toEqual({ average: 4.3, count: 3, counts: [0, 0, 0, 2, 1] });
    const spread = spreadLookalikes([card("1", "Rose", 1), card("2", "Rose", 1), card("3", "Lily", 1), card("4", "Iris", 1)], 1);
    expect(spread.map((p) => p.handle)).toEqual(["1", "3", "2", "4"]);
    expect(isHandle("pink-kurta-set")).toBe(true);
    expect(isHandle("Pink Kurta")).toBe(false);
    expect(linkHref({ type: "collection", handle: "new in" } as never)).toBe("/collections/new%20in");
    expect(collectionHandleOf("/collections/new%20in")).toBe("new in");
  });
});
