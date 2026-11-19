import type { Metadata } from "next";
import { EmptyPanel, PageHeading, eyebrow } from "@/components/commerce/ui";
import { ProductCard } from "@/components/product/ProductCard";
import { SearchControls } from "@/components/search/SearchControls";
import { SuggestedProducts } from "@/components/product/SuggestedProducts";
import { searchProducts } from "@/lib/dogri/catalog";
import { applyListing, parseListingParams } from "@/lib/dogri/listing";

export const metadata: Metadata = { title: "Search", robots: { index: false } };

interface PageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

const MAX_RESULTS = 96;

export default async function SearchPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const query = (Array.isArray(params.q) ? params.q[0] : params.q ?? "").trim().slice(0, 80);
  const { sort } = parseListingParams(params);
  const results = query
    ? applyListing(await searchProducts(query), {
        sort,
        filters: {
          category: [],
          fabric: [],
          colour: [],
          size: [],
          inStock: false,
          priceMin: null,
          priceMax: null,
        },
      })
    : [];

  return (
    <div className="container-premium py-8 md:py-12">
      <PageHeading title="Search" />
      <SearchControls key={query} query={query} sort={sort} showSort={results.length > 1} />

      {!query ? (
        <p className="py-10 text-center text-[13px] text-muted">Search by product name, fabric or colour.</p>
      ) : results.length === 0 ? (
        <EmptyPanel
          title="Nothing found, yet"
          text={`We couldn't find anything for "${query}". Try another word, like a colour or fabric.`}
          label="Browse everything"
          href="/collections/all"
        >
          <SuggestedProducts title="Popular right now" />
        </EmptyPanel>
      ) : (
        <>
          <p className={`${eyebrow} mb-6`}>
            {results.length} result{results.length === 1 ? "" : "s"} for &ldquo;{query}&rdquo;
            {results.length > MAX_RESULTS && ` · showing the first ${MAX_RESULTS}`}
          </p>
          <div className="grid grid-cols-2 gap-x-1 gap-y-7 md:gap-x-1.5 lg:grid-cols-4 lg:gap-y-9">
            {results.slice(0, MAX_RESULTS).map((product) => (
              <ProductCard key={product.handle} product={product} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
