import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SectionHeading } from "@/components/commerce/ui";
import { Breadcrumb } from "@/components/ui/Breadcrumb";
import { ProductCard } from "@/components/product/ProductCard";
import { ProductGallery } from "@/components/product/ProductGallery";
import { ProductDetailsClient } from "@/components/product/ProductDetailsClient";
import { RecentlyViewed } from "@/components/product/RecentlyViewed";
import { productReviews, ratingSummary } from "@/lib/reviews";
import { StickyColumn } from "@/components/product/StickyColumn";
import {
  getAllProducts,
  getCollectionProducts,
  getPages,
  getProduct,
  getSizeOptions,
} from "@/lib/dogri/catalog";
import { feedItemId } from "@/lib/dogri/feed/ids";
import { isHandle } from "@/lib/dogri/links";
import { BRAND } from "@/lib/constants";
import { JsonLd } from "@/components/seo/JsonLd";
import { OG_BASE, absoluteUrl, clip, plainText, pageTitle } from "@/lib/site";
import type { ProductCard as ProductCardData, ProductDetail } from "@/types";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams() {
  return [];
}

async function loadProduct(params: PageProps["params"]) {
  const { slug } = await params;
  return isHandle(slug) ? getProduct(slug) : null;
}

/** Studio's SEO description, else the product description, else a line built from its details. */
function productDescription(product: ProductDetail): string {
  if (product.seo.description) return product.seo.description;
  const fromCopy = plainText(product.description.html);
  if (fromCopy) return clip(fromCopy);
  const { colour, fabric, category } = product.attributes;
  const kind = [colour, fabric, category].filter(Boolean).join(" ").toLowerCase();
  return clip(
    `${product.title}${product.subtitle ? `: ${product.subtitle}` : ""}. ${
      kind ? `A ${kind} from ${BRAND.name}, Jaipur.` : `From ${BRAND.name}, Jaipur.`
    } Shop online with delivery across India.`
  );
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const product = await loadProduct(params);
  if (!product) return { title: "Product Not Found", robots: { index: false } };
  const description = productDescription(product);
  const url = `/products/${product.handle}`;
  const image = product.seo.image ?? product.image;
  return {
    title: pageTitle(product.seo.title),
    description,
    alternates: { canonical: url },
    openGraph: {
      ...OG_BASE,
      title: product.seo.title,
      description,
      url,
      images: image ? [{ url: image.url, alt: image.alt || product.title }] : [],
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

/** schema.org Product data so search engines can show price, stock and (real) ratings. */
function productJsonLd(product: ProductDetail, rating: { average: number; count: number } | null) {
  const url = absoluteUrl(`/products/${product.handle}`);
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    "@id": `${url}#product`,
    name: product.title,
    url,
    description: productDescription(product),
    image: product.images.map((img) => img.url),
    brand: { "@type": "Brand", name: BRAND.name },
    category: product.attributes.category ?? undefined,
    color: product.attributes.colour ?? undefined,
    material: product.attributes.fabric ?? undefined,
    ...(rating
      ? {
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue: rating.average,
            reviewCount: rating.count,
          },
        }
      : {}),
    offers: product.options.map((option) => ({
      "@type": "Offer",
      name: `Size ${option.code}`,
      sku: feedItemId(product.handle, option.code),
      priceCurrency: product.currency,
      price: option.price,
      itemCondition: "https://schema.org/NewCondition",
      availability:
        option.availability === "In Stock"
          ? "https://schema.org/InStock"
          : "https://schema.org/OutOfStock",
      url,
      seller: { "@type": "Organization", name: BRAND.name },
    })),
  };
}

export default async function ProductPage({ params }: PageProps) {
  const product = await loadProduct(params);
  if (!product) redirect("/collections/all");

  const [related, pages, sizeOptions] = await Promise.all([
    relatedProducts(product).catch(() => []),
    getPages().catch(() => []),
    getSizeOptions().catch(() => null),
  ]);
  const shippingPage = pages.find((page) => page.handle.includes("shipping"));
  const { reviews, sample } = productReviews(product.handle, product.images.map((img) => img.url));
  const summary = ratingSummary(reviews);
  // Only real reviews go into search data; sample text never does.
  const realRating = !sample && summary.count > 0 ? { average: summary.average, count: summary.count } : null;
  const collection = product.collections[0];

  return (
    <div className="pb-safe-sticky">
      <JsonLd data={productJsonLd(product, realRating)} />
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
            <ProductGallery images={product.media?.length ? product.media : product.images} title={product.title} handle={product.handle} />
          </StickyColumn>
          <StickyColumn offset={96}>
            <ProductDetailsClient
              product={product}
              sizeOptions={sizeOptions}
              shippingPageHref={shippingPage ? `/pages/${shippingPage.handle}` : null}
            />
          </StickyColumn>
        </div>
      </div>

      {related.length > 0 && (
        <section className="border-t border-border py-12 md:py-16">
          <div className="container-premium">
            <SectionHeading className="mb-8 md:mb-10">You May Also Like</SectionHeading>
            <div className="grid grid-cols-2 gap-x-1 gap-y-7 md:gap-x-1.5 lg:grid-cols-4">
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
