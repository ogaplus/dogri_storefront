/**
 * DOGRI Store public API (v1) — response types for the storefront website.
 *
 * Standalone: no imports, no runtime code. Copy this file into the website project.
 * Every field the API returns is listed here; nothing else is ever returned.
 *
 * Forward compatibility (v1 is additive only): new optional fields, new endpoints and new
 * enum values (for example a new section type or badge) may be added without a version
 * bump. Ignore fields you do not know and render nothing for section types you do not know.
 */

/* ------------------------------------------------------------------ primitives */

export type ApiVersion = "v1";

/** The only two availability states the API ever returns. Never a count. */
export type Availability = "In Stock" | "Sold Out";

/** The website sells single sizes. Each product offers one or more of these. */
/** A Store size ("S", "XS", "3XL") or size + set combination ("M/no-dupatta"); see lib/sizes.ts. */
export type SizeCode = string;

/** ISO 8601 timestamp in UTC, e.g. "2026-11-04T10:30:00.000Z". */
export type IsoDateTime = string;

/** URL-safe handle: ^[a-z0-9]+(-[a-z0-9]+)*$, at most 80 characters. */
export type Handle = string;

/**
 * Known badge values today: "new" | "bestseller" | "limited" | "handcrafted".
 * Typed as string because more may be added; show unknown badges as-is or skip them.
 */
export type Badge = string;

export interface PublicImage {
  /**
   * Absolute https URL. Either Store media (a public CDN file) or an opaque product-photo URL
   * served by the store-images function. Treat it as opaque: do not parse or rewrite it.
   */
  url: string;
  /**
   * Alt text. Falls back to the title / heading of the product, collection, banner or section
   * when the image has none, so it is "" only when there is nothing to fall back to.
   */
  alt: string;
  /** Pixel size when known (Store media); null when unknown (product photos). */
  width: number | null;
  height: number | null;
  tag?: string | null;
}

/** One product gallery item from the Store: a photo or a video (MP4 / WebM reel). */
export interface PublicMedia {
  type: "image" | "video";
  /** Absolute https URL; for a video, a direct file to use as a <video> src. */
  url: string;
  alt: string;
  width: number | null;
  height: number | null;
  /** "image/jpeg", "video/mp4", …; null for product photos. */
  mimeType: string | null;
  /** Set the photo shows ("complete", "top-only", "back", "closeup" …), when tagged. */
  tag?: string | null;
  /** Videos: still frame to show before playing. */
  posterUrl?: string | null;
  /** Videos: length in milliseconds. */
  durationMs?: number | null;
}

export interface PublicSeo {
  /** Falls back to the entity title. */
  title: string;
  /** Falls back to "". */
  description: string;
  /** Share image; falls back to the first image of the entity, else null. */
  image: PublicImage | null;
}

/* ------------------------------------------------------------------ rich text */

/**
 * Tiptap / ProseMirror JSON. Allowed nodes: doc, paragraph, heading (attrs.level 2 | 3 | 4),
 * bulletList, orderedList (attrs.start, attrs.type), listItem, blockquote,
 * image (attrs src, alt, title, width, height), text, hardBreak.
 * Allowed marks on text: bold, italic, link (attrs.href is https:, http: or mailto:).
 */
export interface RichTextMark {
  type: string;
  attrs?: Record<string, unknown>;
}

export interface RichTextNode {
  type: string;
  attrs?: Record<string, unknown>;
  content?: RichTextNode[];
  marks?: RichTextMark[];
  text?: string;
}

export interface RichTextDoc {
  type: "doc";
  content?: RichTextNode[];
}

export interface PublicRichText {
  /** Server-rendered HTML of `doc` using only the allowed elements. "" when empty. */
  html: string;
  /** The same content as JSON, or null when there is no content. */
  doc: RichTextDoc | null;
}

/* ------------------------------------------------------------------ links */

/**
 * A destination inside the storefront or an external URL. Map it to YOUR routes:
 * home → "/", product → "/products/{handle}", collection → "/collections/{handle}",
 * page → "/pages/{handle}", url → the URL as-is (https:, http: or mailto:).
 */
export type PublicLink =
  | { type: "home" }
  | { type: "product" | "collection" | "page"; handle: Handle }
  | { type: "url"; url: string };

export interface PublicCta {
  label: string;
  link: PublicLink;
}

/* ------------------------------------------------------------------ products */

export interface ProductAttributes {
  category: string | null;
  fabric: string | null;
  colour: string | null;
}

export interface ProductCard {
  handle: Handle;
  title: string;
  /** "" when not set. */
  subtitle: string;
  badges: Badge[];
  featured: boolean;
  attributes: ProductAttributes;
  /** Price of the cheapest option (set), in rupees. */
  priceFrom: number;
  /** Compare-at ("was") price of that cheapest option, or null. */
  compareAtPriceFrom: number | null;
  currency: "INR";
  /** "In Stock" when at least one option is in stock right now. */
  availability: Availability;
  /** First gallery image, or null. */
  image: PublicImage | null;
}

export interface ProductOption {
  code: SizeCode;
  /** Price of one piece of this size, in rupees. */
  price: number;
  compareAtPrice: number | null;
  availability: Availability;
}

export interface CollectionRef {
  handle: Handle;
  title: string;
}

export interface ProductDetail extends ProductCard {
  description: PublicRichText;
  highlights: string[];
  options: ProductOption[];
  /**
   * How this product ships. `rules`: the charge depends on the delivery state and
   * the cart, so show it at checkout. `own`: `charge` for one piece plus
   * `extraCharge` for each further piece. `free`: no charge.
   */
  shipping: { mode: "rules" | "own" | "free"; charge: number; extraCharge: number };
  /** Full gallery in display order (image === images[0] when present). */
  images: PublicImage[];
  /** The whole gallery in Studio order, photos and videos (item 1 is always a photo). */
  media?: PublicMedia[];
  sizeChart: PublicImage | null;
  /** Published collections that contain this product. */
  collections: CollectionRef[];
  colours?: ProductColourOption[];
  seo: PublicSeo;
}

export interface ProductColourOption {
  handle: string;
  title: string;
  colour: string | null;
  image: PublicImage | null;
  current: boolean;
}

/* ------------------------------------------------------------------ collections */

export interface CollectionCard {
  handle: Handle;
  title: string;
  featured: boolean;
  image: PublicImage | null;
  /** Number of published products in the collection. */
  productCount: number;
}

export interface CollectionDetail extends CollectionCard {
  description: PublicRichText;
  seo: PublicSeo;
  /** One page of products; see meta.pagination. */
  products: ProductCard[];
}

/* ------------------------------------------------------------------ banners */

export type BannerPlacement = "home_hero" | "home_strip" | "collection_top" | "announcement";

export interface ResponsiveImage {
  desktop: PublicImage;
  /** Use desktop when null. */
  mobile: PublicImage | null;
}

export interface FocusPoint {
  x: number;
  y: number;
}

export interface BannerFocus {
  desktop: FocusPoint | null;
  mobile: FocusPoint | null;
}

export interface PublicBanner {
  placement: BannerPlacement;
  heading: string;
  supportingText: string;
  cta: PublicCta | null;
  image: ResponsiveImage;
  focus?: BannerFocus;
  textTone: "light" | "dark";
  /** Schedule window (null = open-ended). Only banners active at request time are returned. */
  startsAt: IsoDateTime | null;
  endsAt: IsoDateTime | null;
}

/* ------------------------------------------------------------------ pages + sections */

export interface HeroSection {
  type: "hero";
  eyebrow: string;
  heading: string;
  subheading: string;
  cta: PublicCta | null;
  image: ResponsiveImage;
  slides?: PublicImage[];
  textTone: "light" | "dark";
  align: "left" | "center";
}

export interface ImageTextSection {
  type: "image_text";
  eyebrow: string;
  heading: string;
  body: PublicRichText;
  cta: PublicCta | null;
  image: PublicImage | null;
  imagePosition: "left" | "right";
}

export interface FeaturedCollectionSection {
  type: "featured_collection";
  heading: string;
  /** Label for a "view the collection" link to /collections/{collection.handle}. */
  ctaLabel: string;
  collection: CollectionRef;
  /** The first N products of the collection (N chosen in the CMS). */
  products: ProductCard[];
}

export interface FeaturedProductsSection {
  type: "featured_products";
  heading: string;
  products: ProductCard[];
  cta: PublicCta | null;
}

export interface EditorialSection {
  type: "editorial";
  heading: string;
  body: PublicRichText;
  images: PublicImage[];
  layout: "single" | "grid" | "carousel";
}

export interface RichTextSection {
  type: "rich_text";
  heading: string;
  body: PublicRichText;
}

export interface PromoBannerSection {
  type: "promo_banner";
  banner: PublicBanner;
}

/** Presentation only: DOGRI provides no subscription endpoint. */
export interface NewsletterSection {
  type: "newsletter";
  heading: string;
  /** Plain text. */
  body: string;
  buttonLabel: string;
  placeholder: string;
}

/** A Store media library video (MP4 / WebM): a direct file for a <video> src. */
export interface PublicVideo {
  url: string;
  /** "video/mp4" or "video/webm". */
  mimeType: string;
  width: number | null;
  height: number | null;
}

/** Full-width video that plays muted on a loop, with optional words and a button. */
export interface VideoSection {
  type: "video";
  heading: string;
  subheading: string;
  cta: PublicCta | null;
  video: PublicVideo;
  /** Still image shown until the video plays; null = the video's first frame. */
  poster: PublicImage | null;
  layout?: "full" | "contained";
  autoplay?: boolean;
}

export type PublicSection =
  | HeroSection
  | ImageTextSection
  | FeaturedCollectionSection
  | FeaturedProductsSection
  | EditorialSection
  | RichTextSection
  | PromoBannerSection
  | NewsletterSection
  | VideoSection;

export type SectionType = PublicSection["type"];

/** Standard pages only (the homepage is served by /v1/homepage). */
export interface PageSummary {
  handle: Handle;
  title: string;
}

export interface PageDetail {
  handle: Handle;
  title: string;
  template: "home" | "standard";
  /** Visible sections in display order. Sections have no id: use the array index as key. */
  sections: PublicSection[];
  seo: PublicSeo;
}

/* ------------------------------------------------------------------ navigation */

export interface MenuItem {
  label: string;
  /** null = a heading that only groups its children. */
  link: PublicLink | null;
  children: MenuItem[];
}

export interface Navigation {
  header: MenuItem[];
  footer: MenuItem[];
}

/* ------------------------------------------------------------------ store, availability, sitemap, health */

export interface StoreInfo {
  /** false until DOGRI publishes the first release. */
  live: boolean;
  currency: "INR";
  counts: { products: number; collections: number; pages: number };
}

export interface AvailabilityItem {
  handle: Handle;
  availability: Availability;
  options: { code: SizeCode; availability: Availability }[];
}

export interface AvailabilityResult {
  /** Unknown or unpublished handles are omitted. */
  items: AvailabilityItem[];
}

export interface Sitemap {
  products: { handle: Handle }[];
  collections: { handle: Handle }[];
  pages: { handle: Handle }[];
  /** When the live release was published; null when nothing is published. */
  updatedAt: IsoDateTime | null;
}

export interface Health {
  status: "ok" | "unavailable";
  apiVersion: ApiVersion;
  time: IsoDateTime;
  content: { live: boolean; releaseNumber: number | null };
}

/* ------------------------------------------------------------------ envelope */

export interface ReleaseInfo {
  /** Increases by one on every publish and every rollback. */
  number: number;
  publishedAt: IsoDateTime;
}

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export type PreviewState = "draft" | "live" | "historical";

export interface PreviewInfo {
  state: PreviewState;
  /** Ready-made banner text, e.g. "Draft — not published" or "Live — Release #7". */
  label: string;
  /** When the preview token stops working (at most 30 minutes after it was created). */
  expiresAt: IsoDateTime;
}

export interface Meta {
  apiVersion: ApiVersion;
  /** The release the content came from; null when nothing is published (or a draft preview). */
  release: ReleaseInfo | null;
  /** Paginated endpoints only. */
  pagination?: Pagination;
  /** /v1/preview/* responses only. */
  preview?: PreviewInfo;
}

export interface Envelope<T> {
  data: T;
  meta: Meta;
}

export interface PaginatedEnvelope<T> extends Envelope<T> {
  meta: Meta & { pagination: Pagination };
}

/** Any /v1/preview/* response: same body as the live route plus meta.preview. */
export type PreviewEnvelope<E extends Envelope<unknown>> = E & {
  meta: { preview: PreviewInfo };
};

/* ------------------------------------------------------------------ responses per route */

export type HealthResponse = Envelope<Health>;
export type StoreResponse = Envelope<StoreInfo>;
/** null when nothing is published. */
export type HomepageResponse = Envelope<PageDetail | null>;
export type ProductListResponse = PaginatedEnvelope<ProductCard[]>;
export type ProductDetailResponse = Envelope<ProductDetail>;
export type CollectionListResponse = PaginatedEnvelope<CollectionCard[]>;
/** meta.pagination describes data.products. */
export type CollectionDetailResponse = PaginatedEnvelope<CollectionDetail>;
export type PageListResponse = Envelope<PageSummary[]>;
export type PageDetailResponse = Envelope<PageDetail>;
export type NavigationResponse = Envelope<Navigation>;
export type BannerListResponse = Envelope<PublicBanner[]>;
export type AvailabilityResponse = Envelope<AvailabilityResult>;
export type SitemapResponse = Envelope<Sitemap>;

export type PreviewStoreResponse = PreviewEnvelope<StoreResponse>;
export type PreviewHomepageResponse = PreviewEnvelope<HomepageResponse>;
export type PreviewProductListResponse = PreviewEnvelope<ProductListResponse>;
export type PreviewProductDetailResponse = PreviewEnvelope<ProductDetailResponse>;
export type PreviewCollectionListResponse = PreviewEnvelope<CollectionListResponse>;
export type PreviewCollectionDetailResponse = PreviewEnvelope<CollectionDetailResponse>;
export type PreviewPageListResponse = PreviewEnvelope<PageListResponse>;
export type PreviewPageDetailResponse = PreviewEnvelope<PageDetailResponse>;
export type PreviewNavigationResponse = PreviewEnvelope<NavigationResponse>;
export type PreviewBannerListResponse = PreviewEnvelope<BannerListResponse>;
export type PreviewAvailabilityResponse = PreviewEnvelope<AvailabilityResponse>;
export type PreviewSitemapResponse = PreviewEnvelope<SitemapResponse>;

/* ------------------------------------------------------------------ errors */

export type ErrorCode =
  | "invalid_parameter" // 400
  | "token_in_query" // 400
  | "preview_token_required" // 401
  | "invalid_preview_token" // 401
  | "unknown_endpoint" // 404
  | "not_found" // 404
  | "method_not_allowed" // 405
  | "rate_limited" // 429 (see Retry-After)
  | "internal_error" // 500
  | "content_unavailable"; // 503

export interface ErrorResponse {
  error: { code: ErrorCode; message: string };
  meta: { apiVersion: ApiVersion };
}

/** store-images errors (no body details on purpose: every miss looks the same). */
export interface ImageErrorResponse {
  error: {
    code:
      "not_found" | "method_not_allowed" | "rate_limited" | "upstream_error" | "images_unavailable";
  };
}

/* ------------------------------------------------------------------ webhooks */

export type WebhookEvent = "release.published" | "release.rolled_back" | "webhook.test";

export interface WebhookRelease {
  /** Opaque release identifier. */
  id: string;
  /** Same number as meta.release.number / X-Dogri-Release. */
  number: number;
  type: "publish" | "rollback";
}

interface WebhookBase {
  apiVersion: ApiVersion;
  /** Same value as the X-Dogri-Delivery header; identical on every retry of this delivery. */
  deliveryId: string;
  /** When the release went live (not when this attempt was sent). */
  occurredAt: IsoDateTime;
  api: { baseUrl: string };
}

export interface ReleasePublishedWebhook extends WebhookBase {
  event: "release.published";
  release: WebhookRelease & { type: "publish" };
}

export interface ReleaseRolledBackWebhook extends WebhookBase {
  event: "release.rolled_back";
  release: WebhookRelease & { type: "rollback" };
}

export interface WebhookTestWebhook extends WebhookBase {
  event: "webhook.test";
  /** The live release at the time of the test, or null when nothing is published. */
  release: WebhookRelease | null;
}

export type DogriWebhookPayload =
  ReleasePublishedWebhook | ReleaseRolledBackWebhook | WebhookTestWebhook;
