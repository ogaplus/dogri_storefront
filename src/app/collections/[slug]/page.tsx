import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Breadcrumb } from "@/components/ui/Breadcrumb";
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

  const tiles = categoryTiles(products);

  return (
    <div>
      <div className="container-premium py-8 md:py-10">
        <Breadcrumb
          items={[
            { label: "Home", href: "/" },
            ...(slug === ALL_HANDLE ? [] : [{ label: "Shop", href: "/collections/all" }]),
            { label: header.title },
          ]}
          hidden
        />

        <CollectionListingClient
          products={visible}
          total={matching.length}
          facets={listingFacets(products, sizes)}
          state={state}
          emptyCollection={products.length === 0}
          categoryTiles={tiles}
          heading={slug === ALL_HANDLE ? "Shop all styles" : header.title}
          banner={banners[0] ?? null}
        />
      </div>
    </div>
  );
}
