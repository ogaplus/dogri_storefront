import type { Metadata } from "next";
import { Besley, Lato } from "next/font/google";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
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
  getNavigation,
} from "@/lib/dogri/catalog";
import { linkHref, toFooterColumns, toNavEntries } from "@/lib/dogri/links";
import { buildShopByEntry, insertShopBy, withCollectionTiles } from "@/lib/dogri/menu";
import type { CollectionCard, ProductCard } from "@/lib/dogri/types";
import "./globals.css";

// Template 2 type, matching the reference site: Lato for text, Besley for headings.
const body = Lato({
  variable: "--font-body",
  subsets: ["latin"],
  weight: ["300", "400", "700", "900"],
  display: "swap",
});

const display = Besley({
  variable: "--font-display",
  subsets: ["latin"],
  style: ["normal", "italic"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: process.env.SITE_URL ? new URL(process.env.SITE_URL) : undefined,
  title: {
    default: `${BRAND.name} | Kurta Sets & Ethnic Wear from Jaipur`,
    template: `%s | ${BRAND.name}`,
  },
  description: BRAND.description,
  openGraph: {
    title: `${BRAND.name} | Kurta Sets & Ethnic Wear from Jaipur`,
    description: BRAND.tagline,
    type: "website",
  },
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // All cached (React cache + 60s fetch cache); a failure only drops the extras, never the page.
  const [navigation, announcements, collections, readyToShip, products] = await Promise.all([
    getNavigation(),
    getBanners("announcement"),
    getCollections().catch(() => [] as CollectionCard[]),
    getCollectionProducts(READY_TO_SHIP_COLLECTION).catch(() => [] as ProductCard[]),
    getAllProducts().catch(() => [] as ProductCard[]),
  ]);
  // Studio's menu first and intact (with collection photo tiles); the website's "Shop by" goes
  // before Sale.
  const nav = insertShopBy(
    await withCollectionTiles(toNavEntries(navigation.header), collections, getCollectionCover),
    buildShopByEntry(products)
  );

  return (
    <html
      lang="en"
      className={`${body.variable} ${display.variable} h-full antialiased`}
      // The homepage's inline script (IntroCurtain) sets data-intro-seen on <html> before hydration.
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col bg-ivory text-charcoal font-sans overflow-x-hidden">
        <DesignDefs />
        <PreviewBanner />
        <ReadyToShipProvider handles={readyToShip.map((p) => p.handle)}>
        <AppProviders>
          <Header
            nav={nav}
            announcements={announcements.map((banner) => ({
              text: banner.heading || banner.supportingText,
              href: linkHref(banner.cta?.link),
              ctaLabel: banner.cta?.label ?? null,
            }))}
          />
          <main className="flex-1 w-full min-w-0">{children}</main>
          <Footer columns={toFooterColumns(navigation.footer)} />
        </AppProviders>
        </ReadyToShipProvider>
      </body>
    </html>
  );
}
