import type { Metadata } from "next";
import { CategoryGrid, type CategoryTile } from "@/components/home/CategoryGrid";
import { ColourShop } from "@/components/home/ColourShop";
import { ProductRail } from "@/components/home/ProductRail";
import { HeroSlideshow } from "@/components/home/HeroSlideshow";
import { IntroCurtain } from "@/components/home/IntroCurtain";
import { bannerSlide, heroSlides } from "@/components/home/hero-slides";
import { ScrollFx } from "@/components/motion/ScrollFx";
import { RecentlyViewed } from "@/components/product/RecentlyViewed";
import { SectionRenderer } from "@/components/sections/SectionRenderer";
import {
  getAllProducts,
  getBanners,
  getCollectionProducts,
  getCollections,
  getHomepage,
} from "@/lib/dogri/catalog";
import type { CollectionCard, HeroSection } from "@/lib/dogri/types";
import { COLOUR_FAMILIES, colourFamily } from "@/lib/dogri/colour";
import { spreadLookalikes } from "@/lib/spread";
import { BRAND } from "@/lib/constants";
import { JsonLd } from "@/components/seo/JsonLd";
import { OG_BASE, absoluteUrl, siteUrl } from "@/lib/site";
import type { ProductCard } from "@/types";

export async function generateMetadata(): Promise<Metadata> {
  const homepage = await getHomepage().catch(() => null);
  const seo = homepage?.seo;
  // Studio's SEO title only when someone actually set one (it falls back to the page title "Home").
  const customTitle = seo?.title && seo.title !== homepage?.title ? seo.title : null;
  const description = seo?.description || BRAND.description;
  return {
    ...(customTitle ? { title: { absolute: customTitle } } : {}),
    description,
    alternates: { canonical: "/" },
    openGraph: {
      ...OG_BASE,
      url: "/",
      description,
      ...(seo?.image ? { images: [seo.image.url] } : {}),
    },
  };
}

/** Who the shop is, for search engines' brand panel (name, logo, contact, address). */
function storeJsonLd() {
  const url = siteUrl();
  return [
    {
      "@context": "https://schema.org",
      "@type": "OnlineStore",
      "@id": `${url}/#store`,
      name: BRAND.name,
      url,
      logo: absoluteUrl(BRAND.logo.src),
      description: BRAND.description,
      email: BRAND.email,
      telephone: BRAND.phone,
      address: {
        "@type": "PostalAddress",
        streetAddress: "F-50/51, Nandpuri, F-Colony, Near Mangal Manch, Bais Godam",
        addressLocality: "Jaipur",
        addressRegion: "Rajasthan",
        postalCode: "302006",
        addressCountry: "IN",
      },
      ...(BRAND.socials.length > 0 ? { sameAs: BRAND.socials.map((s) => s.href) } : {}),
    },
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      "@id": `${url}/#website`,
      name: BRAND.name,
      url,
      inLanguage: "en-IN",
      publisher: { "@id": `${url}/#store` },
    },
  ];
}

const inStock = (p: ProductCard) => p.availability === "In Stock" && p.image !== null;

/** Most products the colour section filters through (newest first). */
const COLOUR_PRODUCTS = 120;
const SHOW_COLOUR_SHOP = false;
/** Most products in the New Arrivals row (newest first). */
const NEW_ARRIVALS = 12;

/**
 * Homepage. Storefront Studio decides the content and the order of its own sections (hero, product
 * rows, campaign banner, craft story, photo grid, newsletter: add, hide or drag them in Studio).
 * The website adds three blocks of its own around them, all driven by the store's real data:
 *   hero slideshow → category tiles (collections) → New Arrivals → Studio sections… → Shop by colour
 *   → the newsletter and anything Studio placed after it → recently viewed → any Video sections
 *   Studio placed last, right above the footer. (The service promises
 *   — returns, worldwide shipping, payment, COD — open the site footer on every page.)
 * New Arrivals always sits right under the category tiles: Studio's own New Arrivals row is moved
 * there too, so reordering Studio sections never moves it. Shop by colour sits just before Studio's
 * newsletter (or after the last section when there is none).
 */
export default async function HomePage() {
  const [homepage, heroBanners, stripBanners, collections, allProducts] = await Promise.all([
    getHomepage().catch(() => null),
    getBanners("home_hero"),
    getBanners("home_strip"),
    getCollections().catch(() => [] as CollectionCard[]),
    getAllProducts().catch(() => [] as ProductCard[]),
  ]);

  const sections = homepage?.sections ?? [];
  const heroIndex = sections.findIndex((s) => s.type === "hero");
  const hero = heroIndex >= 0 ? (sections[heroIndex] as HeroSection) : null;
  const studioBody = sections.filter((_, i) => i !== heroIndex);
  // Video sections at the very end of Studio's list sit last on the page, right above the footer.
  let closingAt = studioBody.length;
  while (closingAt > 0 && studioBody[closingAt - 1].type === "video") closingAt--;
  const body = studioBody.slice(0, closingAt);
  const closing = studioBody.slice(closingAt);

  // Studio's own New Arrivals row (if it has one) is shown right under the category tiles instead.
  const studioNewArrivalsIndex = body.findIndex(
    (s) =>
      (s.type === "featured_collection" || s.type === "featured_products") &&
      /new.?arrival/i.test(`${s.heading ?? ""} ${s.type === "featured_collection" ? s.collection.handle : ""}`)
  );
  const studioNewArrivals = studioNewArrivalsIndex >= 0 ? [body[studioNewArrivalsIndex]] : [];
  const rest = body.filter((_, i) => i !== studioNewArrivalsIndex);

  // Everything before Studio's newsletter, then the newsletter and whatever follows it.
  const newsletterIndex = rest.findIndex((s) => s.type === "newsletter");
  const beforeColour = newsletterIndex >= 0 ? rest.slice(0, newsletterIndex) : rest;
  const afterColour = newsletterIndex >= 0 ? rest.slice(newsletterIndex) : [];

  // Hero slides: Studio's hero section, then its scheduled hero banners.
  const slides = [...(hero ? heroSlides(hero) : []), ...heroBanners.map(bannerSlide)];

  // Categories: collections marked "Featured" in Studio first, skipping any collection the page
  // already shows as a product row (New Arrivals, Bestsellers…). Up to six tiles.
  const rowHandles = new Set(
    body.flatMap((s) => (s.type === "featured_collection" ? [s.collection.handle] : []))
  );
  const tileSource = collections
    .filter((c) => c.productCount > 0 && !rowHandles.has(c.handle))
    .sort((a, b) => Number(b.featured) - Number(a.featured))
    .slice(0, 6);
  const tiles: CategoryTile[] = await Promise.all(
    tileSource.map(async (c) => ({
      href: `/collections/${c.handle}`,
      title: c.title,
      note: `${c.productCount} ${c.productCount === 1 ? "style" : "styles"}`,
      image:
        c.image ??
        (await getCollectionProducts(c.handle).catch(() => [] as ProductCard[])).find(inStock)?.image ??
        null,
    }))
  );

  const colourProducts = SHOW_COLOUR_SHOP
    ? spreadLookalikes(
        allProducts
          .filter(inStock)
          .slice(0, COLOUR_PRODUCTS)
          .map((p) => ({ ...p, family: colourFamily(p.attributes.colour) }))
      )
    : [];
  const colourFamilies = COLOUR_FAMILIES.filter((f) => colourProducts.some((p) => p.family === f.id)).map(
    ({ id, name, hex }) => ({ id, name, hex })
  );

  // New Arrivals: only in-stock products tagged "new" in the Store; with none tagged, the row hides.
  const marked = allProducts.filter((p) => inStock(p) && p.badges.includes("new"));
  // Skipped when Studio already has its own "New Arrivals" row, so it never shows twice.
  const newArrivals = studioNewArrivals.length > 0 ? [] : marked.slice(0, NEW_ARRIVALS);

  return (
    <>
      <JsonLd data={storeJsonLd()} />
      <h1 className="sr-only">{BRAND.name}: kurta sets and ethnic wear from Jaipur</h1>
      <IntroCurtain />
      <ScrollFx />
      {slides.length > 0 && <HeroSlideshow slides={slides} />}
      <CategoryGrid tiles={tiles} />
      <SectionRenderer sections={studioNewArrivals} heroIsPageHeading={false} />
      <ProductRail title="New Arrivals" products={newArrivals} viewAll={{ label: "View all", href: "/collections/all" }} />
      <SectionRenderer sections={beforeColour} stripBanners={stripBanners} heroIsPageHeading={false} />
      {SHOW_COLOUR_SHOP && <ColourShop products={colourProducts} families={colourFamilies} />}
      <SectionRenderer
        sections={afterColour}
        stripBanners={beforeColour.length === 0 ? stripBanners : []}
        heroIsPageHeading={false}
      />
      <RecentlyViewed />
      <SectionRenderer sections={closing} heroIsPageHeading={false} />
    </>
  );
}
