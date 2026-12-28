import { beforeEach, describe, expect, it } from "vitest";
import { buildProductFeed, feedOptions, readableCase } from "@/lib/dogri/feed/build";
import { feedImageUrl, storePhotoPath } from "@/lib/dogri/feed/images";
import { feedItemId } from "@/lib/dogri/feed/ids";
import type { ProductDetail, ProductOption } from "@/lib/dogri/types";

const option = (code: string, price: number, stocked = true, compareAtPrice: number | null = null): ProductOption => ({
  code,
  price,
  compareAtPrice,
  availability: stocked ? "In Stock" : "Sold Out",
});

const photo = (name: string, tag: string | null = null) => ({
  url: `https://img.test/${name}?a=1&b=2`,
  alt: "",
  width: null,
  height: null,
  tag,
});

const product = (options: ProductOption[], extra: Partial<ProductDetail> = {}) =>
  ({
    handle: "maroon-polka-dot-printed-kurta-pants-in-mul-chanderi-with-a-long-name",
    title: "MAROON POLKA DOT KURTA PANTS IN MUL CHANDERI",
    currency: "INR",
    attributes: { category: "kp", fabric: "MUL CHANDERI", colour: "MAROON" },
    description: { html: "<p>Soft &amp; light</p>", doc: null },
    seo: { title: "", description: "", image: null },
    images: [photo("one", "complete"), photo("two", "top-only")],
    options,
    ...extra,
  }) as unknown as ProductDetail;

const codes = (options: ProductOption[]) => feedOptions(options).map((o) => o.code);

beforeEach(() => {
  process.env.SITE_URL = "https://dogrijaipur.com";
});

describe("which options go in the feed", () => {
  it("sends only the complete set while it is in stock", () => {
    expect(codes([option("M", 2995), option("M/top-only", 2395), option("L", 2995, false)])).toEqual(["M", "L"]);
  });

  it("adds the stocked part when the complete set is sold out", () => {
    expect(codes([option("M", 2995, false), option("M/top-only", 2395), option("L/top-only", 2395, false)])).toEqual([
      "M",
      "M/top-only",
    ]);
  });

  it("keeps a product that is never sold as a complete set", () => {
    expect(codes([option("M/top-only", 2395), option("L/top-only", 2395)])).toEqual(["M/top-only", "L/top-only"]);
    expect(codes([option("M/top-only", 2395, false)])).toEqual(["M/top-only"]);
  });
});

describe("feed text and ids", () => {
  it("fixes capitals only when the whole text is in capitals", () => {
    expect(readableCase("A-LINE KURTA IN MUL CHANDERI")).toBe("A-Line Kurta in Mul Chanderi");
    expect(readableCase("Sky Blue Kurta by DOGRI")).toBe("Sky Blue Kurta by DOGRI");
  });

  it("keeps ids stable, distinct and within 50 characters", () => {
    const handle = "h".repeat(120);
    expect(feedItemId(handle, "M")).toBe(feedItemId(handle, "M"));
    expect(feedItemId(handle, "M")).not.toBe(feedItemId(handle, "M/top-only"));
    expect(feedItemId(handle, "3XL/no-dupatta").length).toBeLessThanOrEqual(50);
  });
});

describe("feed XML", () => {
  it("uses each channel's own stock words", () => {
    const list = [product([option("M", 2995), option("L", 2995, false)])];
    const google = buildProductFeed(list, "google").xml;
    const meta = buildProductFeed(list, "meta").xml;
    expect(google).toContain("<g:availability>in_stock<");
    expect(google).toContain("<g:availability>out_of_stock<");
    expect(meta).toContain("<g:availability>in stock<");
    expect(meta).toContain("<g:availability>out of stock<");
    expect(meta).not.toContain("identifier_exists");
  });

  it("sends the standard shipping weight to Google only", () => {
    const list = [product([option("M", 2995), option("L", 2995)])];
    expect(buildProductFeed(list, "google").xml.match(/<g:shipping_weight>500 g</g)).toHaveLength(2);
    expect(buildProductFeed(list, "meta").xml).not.toContain("shipping_weight");
  });

  it("shows the old price and the sale price", () => {
    const { xml } = buildProductFeed([product([option("M", 2995, true, 3995)])], "google");
    expect(xml).toContain("<g:price>3995.00 INR<");
    expect(xml).toContain("<g:sale_price>2995.00 INR<");
  });

  it("escapes text and links", () => {
    const { xml } = buildProductFeed([product([option("M", 2995)])], "google");
    expect(xml).toContain("Soft &amp; light");
    expect(xml).toContain("https://img.test/one?a=1&amp;b=2");
  });

  it("names a part and leads with its own photo", () => {
    const { xml } = buildProductFeed([product([option("M/top-only", 2395)])], "google");
    expect(xml).toContain("Kurta Pants in Mul Chanderi - Top only<");
    expect(xml).toContain("<g:image_link>https://img.test/two");
  });

  it("leaves out items without a photo or a price", () => {
    expect(buildProductFeed([product([option("M", 2995)], { images: [] }), product([option("M", 0)])], "meta").items).toBe(0);
  });
});

describe("feed photos", () => {
  const token = "83cf018cc4b1ecc3272c62a46d5eb0af";
  const path = `/functions/v1/store-images/v1/photos/${token}`;

  it("serves product photos from the shop's own domain", () => {
    expect(feedImageUrl(`https://ref.supabase.co${path}`)).toBe(`https://dogrijaipur.com/feed-images/${token}.jpg`);
    expect(feedImageUrl("https://media.test/banner.jpg")).toBe("https://media.test/banner.jpg");
  });

  it("accepts only a product photo name", () => {
    expect(storePhotoPath(`${token}.jpg`)).toBe(path);
    for (const file of [token, `${token}.png`, "../secret.jpg", `x${token}.jpg`]) expect(storePhotoPath(file)).toBeNull();
  });
});
