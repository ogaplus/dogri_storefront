import { BRAND } from "@/lib/constants";
import { categoryInfo } from "@/lib/set-options";
import { feedImageUrl } from "@/lib/dogri/feed/images";
import { feedGroupId, feedItemId } from "@/lib/dogri/feed/ids";
import type { SizeOptionsData } from "@/lib/sizes";
import { absoluteUrl, clip, plainText } from "@/lib/site";
import type { ProductDetail, ProductOption, PublicImage } from "@/lib/dogri/types";

export type FeedChannel = "google" | "meta";

const GOOGLE_CATEGORY_ID = "5388";
const GOOGLE_SHIPPING_WEIGHT = "500 g";
const MAX_EXTRA_PHOTOS = 10;
const SMALL_WORDS = new Set(["a", "an", "and", "by", "for", "in", "of", "on", "or", "the", "to", "with"]);

const LIMITS = {
  google: { title: 150, description: 5000 },
  meta: { title: 200, description: 5000 },
} as const;

const AVAILABILITY = {
  google: { in: "in_stock", out: "out_of_stock" },
  meta: { in: "in stock", out: "out of stock" },
} as const;

function splitCode(code: string): { size: string; set: string } {
  const [size, set = ""] = code.split("/");
  return { size, set };
}

function setTitle(set: string, sizeOptions: SizeOptionsData | null): string {
  const label = sizeOptions?.sets.find((option) => option.code === set)?.label ?? set.replace(/-/g, " ");
  return label.charAt(0).toUpperCase() + label.slice(1);
}

export function readableCase(text: string): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (/\p{Ll}/u.test(clean)) return clean;
  return clean
    .toLowerCase()
    .split(" ")
    .map((word, index) =>
      index > 0 && SMALL_WORDS.has(word)
        ? word
        : word.replace(/(^|[-/(&])(\p{L})/gu, (_, before: string, letter: string) => before + letter.toUpperCase())
    )
    .join(" ");
}

export function feedOptions(options: ProductOption[]): ProductOption[] {
  const complete = options.filter((option) => !splitCode(option.code).set);
  if (complete.some((option) => option.availability === "In Stock")) return complete;
  const stockedPart = options.find((option) => option.availability === "In Stock");
  if (!stockedPart) return complete.length > 0 ? complete : options;
  const { set } = splitCode(stockedPart.code);
  const part = options.filter(
    (option) => splitCode(option.code).set === set && option.availability === "In Stock"
  );
  return [...complete, ...part];
}

function escapeXml(value: string): string {
  return value
    .replace(/[^\t\n\r\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function tag(name: string, value: string | null | undefined): string {
  return value ? `      <g:${name}>${escapeXml(value)}</g:${name}>\n` : "";
}

function photosFor(images: PublicImage[], set: string): PublicImage[] {
  if (!set) return images;
  return [...images.filter((image) => image.tag === set), ...images.filter((image) => image.tag !== set)];
}

function describe(product: ProductDetail, title: string): string {
  const copy = plainText(product.description.html) || product.seo.description.trim();
  if (copy) return copy;
  const { colour, fabric } = product.attributes;
  const kind = categoryInfo(product.attributes.category)?.label;
  const details = [
    colour && `Colour: ${readableCase(colour)}`,
    fabric && `Fabric: ${readableCase(fabric)}`,
    kind && `Style: ${kind}`,
  ].filter(Boolean);
  return [`${title} from ${BRAND.name}, Jaipur.`, ...details].join(" ");
}

function itemXml(
  product: ProductDetail,
  option: ProductOption,
  channel: FeedChannel,
  sizeOptions: SizeOptionsData | null
): string {
  const { size, set } = splitCode(option.code);
  const [main, ...others] = photosFor(product.images, set);
  if (!main || !(option.price > 0)) return "";

  const baseTitle = readableCase(product.title);
  const title = set ? `${baseTitle} - ${setTitle(set, sizeOptions)}` : baseTitle;
  const wasPrice = !set && option.compareAtPrice && option.compareAtPrice > option.price ? option.compareAtPrice : null;
  const money = (rupees: number) => `${rupees.toFixed(2)} ${product.currency}`;
  const { colour, fabric, category } = product.attributes;

  return [
    "    <item>\n",
    tag("id", feedItemId(product.handle, option.code)),
    tag("item_group_id", feedGroupId(product.handle)),
    tag("title", clip(title, LIMITS[channel].title)),
    tag("description", clip(describe(product, title), LIMITS[channel].description)),
    tag("link", absoluteUrl(`/products/${product.handle}`)),
    tag("image_link", feedImageUrl(main.url)),
    ...others.slice(0, MAX_EXTRA_PHOTOS).map((image) => tag("additional_image_link", feedImageUrl(image.url))),
    tag("availability", AVAILABILITY[channel][option.availability === "In Stock" ? "in" : "out"]),
    tag("price", money(wasPrice ?? option.price)),
    tag("sale_price", wasPrice ? money(option.price) : null),
    tag("brand", BRAND.name),
    tag("condition", "new"),
    tag("size", size),
    tag("color", colour && readableCase(colour)),
    tag("material", fabric && readableCase(fabric)),
    tag("gender", "female"),
    tag("age_group", "adult"),
    tag("google_product_category", GOOGLE_CATEGORY_ID),
    tag("product_type", categoryInfo(category)?.label),
    tag("identifier_exists", channel === "google" ? "no" : null),
    tag("shipping_weight", channel === "google" ? GOOGLE_SHIPPING_WEIGHT : null),
    "    </item>\n",
  ].join("");
}

export function buildProductFeed(
  products: ProductDetail[],
  channel: FeedChannel,
  sizeOptions: SizeOptionsData | null = null
): { xml: string; items: number } {
  const items = products
    .flatMap((product) =>
      feedOptions(product.options).map((option) => itemXml(product, option, channel, sizeOptions))
    )
    .filter(Boolean);
  const xml =
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">\n' +
    "  <channel>\n" +
    `    <title>${escapeXml(BRAND.name)}</title>\n` +
    `    <link>${escapeXml(absoluteUrl("/"))}</link>\n` +
    `    <description>${escapeXml(`${BRAND.name} products`)}</description>\n` +
    items.join("") +
    "  </channel>\n</rss>\n";
  return { xml, items: items.length };
}
