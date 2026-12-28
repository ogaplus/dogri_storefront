import type { Metadata } from "next";
import { Lato } from "next/font/google";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { HideOnPaths } from "@/components/layout/HideOnPaths";
import { NewsletterPopup } from "@/components/layout/NewsletterPopup";
import { PreviewBanner } from "@/components/layout/PreviewBanner";
import { DesignDefs } from "@/components/ui/DesignDefs";
import { AppProviders } from "@/components/providers/AppProviders";
import { BRAND, READY_TO_SHIP_COLLECTION } from "@/lib/constants";
import { ReadyToShipProvider } from "@/components/providers/ReadyToShip";
import {
  getAllProducts,
  getBanners,
  getCollectionCover,
  getCollectionProducts,
  getCollections,
  getHomepage,
  getFooterCards,
  getNavigation,
} from "@/lib/dogri/catalog";
import { linkHref, toFooterColumns, toNavEntries } from "@/lib/dogri/links";
import { buildShopByEntry, insertShopBy, withCollectionTiles } from "@/lib/dogri/menu";
import type { CollectionCard, ProductCard } from "@/lib/dogri/types";
import { isPrivatePreview, siteUrl } from "@/lib/site";
import "./globals.css";

const GTM_ID = "GTM-PRS6NKC7";
const LIVE_SITE = "https://dogrijaipur.com";
const META_DOMAIN_VERIFICATION = "981d8xrgx696fxgv337p10qkjdwc6o";

// Template 2 type: one family everywhere (Lato), the same face as the nav labels. Headings,
// hero copy and labels only change size, weight, case and tracking, never the font.
const body = Lato({
  variable: "--font-body",
  subsets: ["latin"],
  weight: ["300", "400", "700", "900"],
  style: ["normal", "italic"],
  display: "swap",
});

const DEFAULT_TITLE = `${BRAND.name} | Kurta Sets & Ethnic Wear from Jaipur`;

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: DEFAULT_TITLE, template: `%s | ${BRAND.name}` },
  description: BRAND.description,
  applicationName: BRAND.name,
  category: "fashion",
  openGraph: {
    title: DEFAULT_TITLE,
    description: BRAND.description,
    siteName: BRAND.name,
    locale: "en_IN",
    type: "website",
  },
  twitter: { card: "summary_large_image" },
  // The private preview must never land in search results, even if a link leaks.
  robots: isPrivatePreview()
    ? { index: false, follow: false }
    : { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 },
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // All cached (React cache + 60s fetch cache); a failure only drops the extras, never the page.
  const [navigation, announcements, collections, readyToShip, products, homepage, heroBanners, footerCards] = await Promise.all([
    getNavigation(),
    getBanners("announcement"),
    getCollections().catch(() => [] as CollectionCard[]),
    getCollectionProducts(READY_TO_SHIP_COLLECTION).catch(() => [] as ProductCard[]),
    getAllProducts().catch(() => [] as ProductCard[]),
    getHomepage().catch(() => null),
    getBanners("home_hero"),
    getFooterCards(),
  ]);
  // Studio's menu first and intact (with collection photo tiles); the website's "Shop by" goes
  // before Sale.
  const nav = insertShopBy(
    await withCollectionTiles(toNavEntries(navigation.header), collections, getCollectionCover),
    buildShopByEntry(products)
  );

  // Sign-up popup photos (a small carousel): the featured collection's cover first (the bridal
  // shot customers see first), then the homepage hero and its banners (portrait mobile crop when
  // there is one), then other covers. Up to three, no repeats.
  const heroImages = [
    ...(homepage?.sections ?? []).flatMap((section) => (section.type === "hero" ? [section.image] : [])),
    ...heroBanners.map((banner) => banner.image),
  ].map((image) => (image.mobile ?? image.desktop).url);
  const coverImages = [...collections]
    .sort((a, b) => Number(b.featured) - Number(a.featured))
    .flatMap((c) => (c.image ? [c.image.url] : []));
  const popupImages = [...new Set([...coverImages.slice(0, 1), ...heroImages, ...coverImages.slice(1)])].slice(0, 3);

  const newsletterSection = homepage?.sections.find((section) => section.type === "newsletter");
  const newsletter = newsletterSection
    ? {
        heading: newsletterSection.heading,
        body: newsletterSection.body,
        buttonLabel: newsletterSection.buttonLabel,
        placeholder: newsletterSection.placeholder,
      }
    : null;

  const loadTagManager = siteUrl() === LIVE_SITE;

  return (
    <html
      lang="en"
      className={`${body.variable} h-full antialiased`}
      // The homepage's inline script (IntroCurtain) sets data-intro-seen on <html> before hydration.
      suppressHydrationWarning
    >
      <head>
        <meta name="facebook-domain-verification" content={META_DOMAIN_VERIFICATION} />
        {loadTagManager && (
          <>
            <script async src={`https://www.googletagmanager.com/gtm.js?id=${GTM_ID}`} />
            <script
              dangerouslySetInnerHTML={{
                __html:
                  "window.dataLayer = window.dataLayer || [];\nfunction gtag(){dataLayer.push(arguments);}\ngtag('js', new Date());",
              }}
            />
          </>
        )}
      </head>
      <body className="min-h-full flex flex-col bg-ivory text-charcoal font-sans overflow-x-hidden">
        <DesignDefs />
        <PreviewBanner />
        <ReadyToShipProvider handles={readyToShip.map((p) => p.handle)}>
        <AppProviders>
          {/* Checkout has its own minimal header (logo + bag) and no footer, like a hosted checkout. */}
          <HideOnPaths paths={["/checkout"]}>
          <Header
            nav={nav}
            announcements={announcements.map((banner) => ({
              text: banner.heading || banner.supportingText,
              href: linkHref(banner.cta?.link),
              ctaLabel: banner.cta?.label ?? null,
            }))}
          />
          </HideOnPaths>
          <main className="flex-1 w-full min-w-0">{children}</main>
          <HideOnPaths paths={["/checkout"]}>
            <Footer columns={toFooterColumns(navigation.footer)} cards={footerCards} newsletter={newsletter} />
          </HideOnPaths>
          <NewsletterPopup images={popupImages} />
        </AppProviders>
        </ReadyToShipProvider>
      </body>
    </html>
  );
}
