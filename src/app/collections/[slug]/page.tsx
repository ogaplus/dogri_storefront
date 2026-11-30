import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeading } from "@/components/commerce/ui";
import { Breadcrumb } from "@/components/ui/Breadcrumb";
import { StoreImage } from "@/components/ui/StoreImage";
import { CollectionListingClient } from "@/components/collection/CollectionListingClient";
import {
  getAllProducts,
  getBanners,
  getCollection,
  getCollectionProducts,
  getInStockSizes,
} from "@/lib/dogri/catalog";
import { isHandle } from "@/lib/dogri/links";
import {
  LISTING_PAGE_SIZE,
  applyListing,
  listingFacets,
  parseListingParams,
} from "@/lib/dogri/listing";
import { categoryTiles } from "@/lib/dogri/menu";
import type { PublicImage } from "@/types";
import { BRAND } from "@/lib/constants";
import { OG_BASE, clip, plainText } from "@/lib/site";

/** `/collections/all` lists every published product ("Shop all"). */
const ALL_HANDLE = "all";

interface PageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

interface ListingHeader {
  title: string;
  descriptionHtml: string;
  image: PublicImage | null;
  seoTitle: string;
  seoDescription: string;
}

async function loadHeader(slug: string): Promise<ListingHeader | null> {
  if (slug === ALL_HANDLE) {
    return {
      title: "Shop All",
      descriptionHtml: "",
      image: null,
      seoTitle: "Shop All",
      seoDescription: "Browse every piece in the collection.",
    };
  }
  if (!isHandle(slug)) return null;
  const collection = await getCollection(slug);
  if (!collection) return null;
  return {
    title: collection.title,
    descriptionHtml: collection.description.html,
    image: collection.image,
    seoTitle: collection.seo.title,
    seoDescription: collection.seo.description,
  };
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const header = await loadHeader(slug);
  if (!header) return { title: "Collection Not Found", robots: { index: false } };
  // Studio's SEO description, else the collection's own text, else a generated line.
  const description =
    header.seoDescription ||
    clip(plainText(header.descriptionHtml)) ||
    `Shop ${header.title} at ${BRAND.name}: kurta sets and ethnic wear from Jaipur, delivered across India.`;
  const url = `/collections/${slug}`;
  return {
    title: header.seoTitle,
    description,
    alternates: { canonical: url },
    openGraph: {
      ...OG_BASE,
      title: header.seoTitle,
      description,
      url,
      ...(header.image ? { images: [{ url: header.image.url, alt: header.image.alt || header.title }] } : {}),
    },
  };
}

export default async function CollectionPage({ params, searchParams }: PageProps) {
  const { slug } = await params;
  const header = await loadHeader(slug);
  if (!header) notFound();

  const state = parseListingParams(await searchParams);
  const [products, banners] = await Promise.all([
    slug === ALL_HANDLE ? getAllProducts() : getCollectionProducts(slug),
    getBanners("collection_top"),
  ]);
  // Size filter data; if availability is down the page still works without it.
  const sizes = await getInStockSizes(products.map((p) => p.handle)).catch(() => undefined);
  const matching = applyListing([...products], state, sizes);
  const visible = matching.slice(0, state.page * LISTING_PAGE_SIZE);

  return (
    <div>
      {header.image && (
        <div className="relative h-[220px] overflow-hidden bg-sand md:h-[360px]">
          <StoreImage
            src={header.image.url}
            alt={header.image.alt || header.title}
            fill
            className="object-cover object-[center_20%]"
            sizes="100vw"
            priority
          />
          <div className="absolute inset-0 bg-charcoal/30" />
          <div className="absolute inset-0 flex items-center justify-center px-4 text-center">
            <h1 className="font-serif text-[28px] tracking-[0.06em] text-ivory md:text-[40px]">{header.title}</h1>
          </div>
        </div>
      )}

      <div className="container-premium py-8 md:py-10">
        <Breadcrumb
          items={[
            { label: "Home", href: "/" },
            ...(slug === ALL_HANDLE ? [] : [{ label: "Shop", href: "/collections/all" }]),
            { label: header.title },
          ]}
        />

        {!header.image && <PageHeading title={header.title} className={header.descriptionHtml ? "mb-4 md:mb-5" : undefined} />}
        {header.descriptionHtml && (
          <div
            className="dogri-rich-text mx-auto mb-10 max-w-2xl text-center text-[13px] leading-relaxed text-charcoal/80"
            dangerouslySetInnerHTML={{ __html: header.descriptionHtml }}
          />
        )}

        <CollectionListingClient
          products={visible}
          total={matching.length}
          facets={listingFacets(products, sizes)}
          state={state}
          emptyCollection={products.length === 0}
          categoryTiles={categoryTiles(products)}
          banner={banners[0] ?? null}
        />
      </div>
    </div>
  );
}
