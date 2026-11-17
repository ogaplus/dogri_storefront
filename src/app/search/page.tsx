import type { Metadata } from "next";
import { EmptyPanel, PageHeading, eyebrow } from "@/components/commerce/ui";
import { ProductCard } from "@/components/product/ProductCard";
import { SearchControls } from "@/components/search/SearchControls";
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
          title="No results found"
          text={`We couldn't find anything for "${query}". Try a different keyword.`}
          label="Shop All"
          href="/collections/all"
        />
      ) : (
        <>
          <p className={`${eyebrow} mb-6`}>
            {results.length} result{results.length === 1 ? "" : "s"} for &ldquo;{query}&rdquo;
            {results.length > MAX_RESULTS && ` · showing the first ${MAX_RESULTS}`}
          </p>
          <div className="grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-4 lg:grid-cols-4 lg:gap-x-[22px] lg:gap-y-10">
            {results.slice(0, MAX_RESULTS).map((product) => (
              <ProductCard key={product.handle} product={product} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
