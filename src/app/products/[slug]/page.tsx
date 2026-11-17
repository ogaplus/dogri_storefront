import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SectionHeading } from "@/components/commerce/ui";
import { Breadcrumb } from "@/components/ui/Breadcrumb";
import { ProductCard } from "@/components/product/ProductCard";
import { ProductGallery } from "@/components/product/ProductGallery";
import { ProductDetailsClient, type ProductOffer } from "@/components/product/ProductDetailsClient";
import { RecentlyViewed } from "@/components/product/RecentlyViewed";
import { StickyColumn } from "@/components/product/StickyColumn";
import {
  getAllProducts,
  getBanners,
  getCollectionProducts,
  getPages,
  getProduct,
} from "@/lib/dogri/catalog";
import { isHandle, linkHref } from "@/lib/dogri/links";
import { BRAND } from "@/lib/constants";
import type { ProductCard as ProductCardData, ProductDetail } from "@/types";

interface PageProps {
  params: Promise<{ slug: string }>;
}

async function loadProduct(params: PageProps["params"]) {
  const { slug } = await params;
  return isHandle(slug) ? getProduct(slug) : null;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const product = await loadProduct(params);
  if (!product) return { title: "Product Not Found" };
  return {
    title: product.seo.title,
    description: product.seo.description || undefined,
    alternates: { canonical: `/products/${product.handle}` },
    openGraph: {
      title: product.seo.title,
      description: product.seo.description || undefined,
      images: product.seo.image ? [product.seo.image.url] : [],
    },
  };
}

/** Same collection first, then same category; in-stock products only. */
async function relatedProducts(product: ProductDetail): Promise<ProductCardData[]> {
  const pool = product.collections[0]
    ? await getCollectionProducts(product.collections[0].handle)
    : (await getAllProducts()).filter(
        (p) =>
          p.attributes.category &&
          p.attributes.category === product.attributes.category
      );
  return pool
    .filter((p) => p.handle !== product.handle && p.availability === "In Stock")
    .slice(0, 4);
}

/** schema.org Product data so search engines can show price and stock. */
function productJsonLd(product: ProductDetail) {
  const site = process.env.SITE_URL?.replace(/\/+$/, "") ?? "";
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.title,
    description: product.seo.description || product.subtitle || undefined,
    image: product.images.map((img) => img.url),
    brand: { "@type": "Brand", name: BRAND.name },
    category: product.attributes.category ?? undefined,
    color: product.attributes.colour ?? undefined,
    material: product.attributes.fabric ?? undefined,
    offers: product.options.map((option) => ({
      "@type": "Offer",
      name: `Size ${option.code}`,
      priceCurrency: product.currency,
      price: option.price,
      availability:
        option.availability === "In Stock"
          ? "https://schema.org/InStock"
          : "https://schema.org/OutOfStock",
      url: `${site}/products/${product.handle}`,
    })),
  };
}

export default async function ProductPage({ params }: PageProps) {
  const product = await loadProduct(params);
  if (!product) notFound();

  const [related, pages, banners] = await Promise.all([
    relatedProducts(product).catch(() => []),
    getPages().catch(() => []),
    getBanners("announcement"),
  ]);
  // Live announcements from Storefront Studio, shown under the price (the offer strip).
  const offers: ProductOffer[] = banners
    .map((banner) => ({ text: banner.heading || banner.supportingText, href: linkHref(banner.cta?.link) }))
    .filter((offer) => offer.text)
    .slice(0, 2);
  const shippingPage = pages.find((page) => page.handle.includes("shipping"));
  const collection = product.collections[0];

  return (
    <div className="pb-safe-sticky">
      <script
        type="application/ld+json"
        // JSON.stringify escapes quotes; "<" is escaped so the data can't close the tag.
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(productJsonLd(product)).replace(/</g, "\\u003c"),
        }}
      />
      <div className="container-premium py-6 md:py-10">
        <Breadcrumb
          items={[
            { label: "Home", href: "/" },
            collection
              ? { label: collection.title, href: `/collections/${collection.handle}` }
              : { label: "Shop", href: "/collections/all" },
            { label: product.title },
          ]}
        />

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-14 xl:gap-20">
          {/* The shorter column sticks while the taller one scrolls. 6rem clears the one-row header. */}
          <StickyColumn offset={96} minTop={56}>
            <ProductGallery images={product.images} title={product.title} />
          </StickyColumn>
          <StickyColumn offset={96}>
            <ProductDetailsClient
              product={product}
              shippingPageHref={shippingPage ? `/pages/${shippingPage.handle}` : null}
              offers={offers}
            />
          </StickyColumn>
        </div>
      </div>

      {related.length > 0 && (
        <section className="border-t border-border py-12 md:py-16">
          <div className="container-premium">
            <SectionHeading className="mb-8 md:mb-10">You May Also Like</SectionHeading>
            <div className="grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-4 lg:grid-cols-4 lg:gap-x-[22px]">
              {related.map((p) => (
                <ProductCard key={p.handle} product={p} />
              ))}
            </div>
          </div>
        </section>
      )}

      <RecentlyViewed excludeHandle={product.handle} />
    </div>
  );
}
