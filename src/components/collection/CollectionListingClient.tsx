"use client";

import { Suspense, useMemo, useRef, useState, useTransition } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { ArrowUpDown, ChevronDown, Minus, Plus, SlidersHorizontal, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import { CategoryStrip } from "@/components/collection/CategoryStrip";
import { CollectionWaitlist } from "@/components/collection/CollectionWaitlist";
import { ListingBanner } from "@/components/collection/ListingBanner";
import { btnOutline, btnPrimary, eyebrow, fieldInput, textAction } from "@/components/commerce/ui";
import { ProductCard } from "@/components/product/ProductCard";
import {
  LISTING_PAGE_SIZE,
  SORT_OPTIONS,
  activeFilterCount,
  applyListing,
  parseListingParams,
  attributeKey,
  attributeLabel,
  categoryLabel,
  listingToSearchParams,
  type FacetOption,
  type ListingFacets,
  type ListingFilters,
  type ListingSort,
  type ListingState,
} from "@/lib/dogri/listing";
import type { CategoryTile } from "@/lib/dogri/menu";
import type { PublicBanner } from "@/lib/dogri/types";
import type { SizeCode } from "@/types";
import { cn, formatPrice } from "@/lib/utils";
import type { ProductCard as ProductCardData } from "@/types";
import { Spinner } from "@/components/ui/Loader";

type ListFilterKey = "category" | "fabric" | "colour";

interface Props {
  handle: string;
  products: ProductCardData[];
  sizes: Record<string, SizeCode[]> | null;
  facets: ListingFacets;
  /** The collection has no products at all (as opposed to none matching the filters). */
  emptyCollection: boolean;
  /** One photo tile per category in the whole collection (empty = no strip). */
  categoryTiles: CategoryTile[];
  /** Studio's "collection_top" banner, shown as a wide tile after the first row of products. */
  banner: PublicBanner | null;
  heading?: string;
}

/** The banner sits after this many products in the DOM; the grid places it in the second row. */
const BANNER_AFTER = 3;

const DEFAULT_STATE = parseListingParams({});

const SHOP_ALL_HANDLE = "all";

const GRID_PHOTO_SIZES = "(max-width: 767px) 50vw, (max-width: 1535px) 30vw, 22vw";

function searchRecord(search: URLSearchParams): Record<string, string[]> {
  const record: Record<string, string[]> = {};
  search.forEach((value, key) => {
    (record[key] ??= []).push(value);
  });
  return record;
}

export function CollectionListingClient(props: Props) {
  return (
    <Suspense fallback={<Listing {...props} state={DEFAULT_STATE} />}>
      <ListingFromUrl {...props} />
    </Suspense>
  );
}

function ListingFromUrl(props: Props) {
  const search = useSearchParams();
  const state = useMemo(() => parseListingParams(searchRecord(search)), [search]);
  return <Listing {...props} state={state} />;
}

function Listing({
  handle,
  products: allProducts,
  sizes,
  facets,
  state,
  emptyCollection,
  categoryTiles,
  banner,
  heading,
}: Props & { state: ListingState }) {
  const pathname = usePathname();
  const sizeIndex = useMemo(() => (sizes ? new Map(Object.entries(sizes)) : undefined), [sizes]);
  const matching = useMemo(
    () => applyListing([...allProducts], state, sizeIndex),
    [allProducts, state, sizeIndex]
  );
  const total = matching.length;
  const products = matching.slice(0, state.page * LISTING_PAGE_SIZE);
  const [pending, startTransition] = useTransition();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const reduce = useReducedMotion();
  const resultsRef = useRef<HTMLDivElement>(null);

  const showResults = () => {
    requestAnimationFrame(() => {
      resultsRef.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
    });
  };
  const { filters } = state;
  const activeCount = activeFilterCount(filters);

  const hrefOf = (next: ListingState) => {
    const query = listingToSearchParams(next).toString();
    return query ? `${pathname}?${query}` : pathname;
  };

  const navigate = (next: ListingState) => {
    startTransition(() => {
      window.history.pushState(null, "", hrefOf(next));
    });
  };

  const setFilters = (patch: Partial<ListingFilters>) =>
    navigate({ ...state, filters: { ...filters, ...patch }, page: 1 });

  const toggle = (key: ListFilterKey, value: string) => {
    const current = filters[key];
    const exists = current.some((v) => attributeKey(v) === attributeKey(value));
    setFilters({
      [key]: exists
        ? current.filter((v) => attributeKey(v) !== attributeKey(value))
        : [...current, value],
    });
  };

  const everything: ListingState = { ...state, page: 1, filters: DEFAULT_STATE.filters };
  const clearAll = () => navigate(everything);
  const onShopAllPage = handle === SHOP_ALL_HANDLE;

  const toggleSize = (code: SizeCode) =>
    setFilters({
      size: filters.size.includes(code)
        ? filters.size.filter((s) => s !== code)
        : [...filters.size, code],
    });

  const isChecked = (key: ListFilterKey, value: string) =>
    filters[key].some((v) => attributeKey(v) === attributeKey(value));

  // Sub-category strip: one category at a time; the active tile clears the category filter.
  const isCategoryActive = (value: string) =>
    filters.category.some((v) => attributeKey(v) === attributeKey(value));
  const categoryTarget = (tile: CategoryTile): ListingState => ({
    ...state,
    page: 1,
    filters: {
      ...filters,
      category: filters.category.length === 1 && isCategoryActive(tile.value) ? [] : [tile.value],
    },
  });

  const facetGroup = (title: string, key: ListFilterKey, options: FacetOption[]) =>
    options.length > 1 || filters[key].length > 0 ? (
      <FilterGroup title={title}>
        {options.map((option) => (
          <CheckRow
            key={option.value}
            label={option.label}
            count={option.count}
            checked={isChecked(key, option.value)}
            onChange={() => toggle(key, option.value)}
          />
        ))}
      </FilterGroup>
    ) : null;

  const filterPanel = (withTitle: boolean) => (
    <div>
      {(withTitle || activeCount > 0) && (
        <div className={cn("flex items-center border-b border-border pb-4", withTitle ? "justify-between" : "justify-end")}>
          {withTitle && (
            <h3 className="font-serif text-[18px] tracking-[0.04em]">
              Filters {activeCount > 0 && <span className="font-sans text-[12px] text-muted">({activeCount})</span>}
            </h3>
          )}
          {activeCount > 0 && (
            <button type="button" onClick={clearAll} className={textAction}>
              Clear All
            </button>
          )}
        </div>
      )}

      {facetGroup("Category", "category", facets.category)}

      {facets.size.length > 0 && (
        <FilterGroup title="Size">
          <div className="flex flex-wrap gap-2">
            {facets.size.map((option) => {
              const code = option.value as SizeCode;
              const active = filters.size.includes(code);
              const empty = option.count === 0 && !active;
              return (
                <button
                  key={code}
                  type="button"
                  disabled={empty}
                  aria-pressed={active}
                  onClick={() => toggleSize(code)}
                  className={cn(
                    "h-9 min-w-11 border px-3 text-[12px] transition-colors",
                    active
                      ? "border-terracotta bg-terracotta text-white"
                      : empty
                        ? "cursor-not-allowed border-border/70 text-charcoal/35"
                        : "border-border bg-white hover:border-charcoal"
                  )}
                  title={`${option.count} in stock`}
                >
                  {code}
                </button>
              );
            })}
          </div>
          <p className="text-[11px] text-muted">Shows products with the size in stock.</p>
        </FilterGroup>
      )}

      {facets.priceMax > facets.priceMin && (
        <FilterGroup title="Price">
          <PriceRange
            key={`${filters.priceMin}-${filters.priceMax}`}
            min={filters.priceMin}
            max={filters.priceMax}
            onApply={(priceMin, priceMax) => setFilters({ priceMin, priceMax })}
          />
          <p className="text-[11px] text-muted">
            Range: {formatPrice(facets.priceMin)} – {formatPrice(facets.priceMax)}
          </p>
        </FilterGroup>
      )}

      {facetGroup("Colour", "colour", facets.colour)}
      {facetGroup("Fabric", "fabric", facets.fabric)}

      <FilterGroup title="Availability">
        <CheckRow
          label="In stock only"
          checked={filters.inStock}
          onChange={() => setFilters({ inStock: !filters.inStock })}
        />
      </FilterGroup>
    </div>
  );

  const cells = products.map((product, index) => (
    <div key={product.handle} className="animate-fade-in">
      <ProductCard product={product} sizes={GRID_PHOTO_SIZES} eager={index < 4} />
    </div>
  ));
  if (banner && products.length >= 2) {
    // Grid row 2, two columns wide on tablet and desktop, the full row on mobile.
    cells.splice(
      Math.min(BANNER_AFTER, cells.length),
      0,
      <div key="listing-banner" className="animate-fade-in col-span-2 row-start-2 flex">
        <ListingBanner banner={banner} currentPath={pathname} />
      </div>
    );
  }

  if (emptyCollection) {
    return <CollectionWaitlist handle={handle} title={heading ?? ""} />;
  }

  return (
    <div className="pb-16 lg:pb-0">
      <CategoryStrip
        tiles={categoryTiles}
        isActive={(tile) => isCategoryActive(tile.value)}
        hrefFor={(tile) => hrefOf(categoryTarget(tile))}
        onSelect={(tile) => {
          navigate(categoryTarget(tile));
          showResults();
        }}
        shopAllHref={onShopAllPage ? hrefOf(everything) : `/collections/${SHOP_ALL_HANDLE}`}
        onShopAll={
          onShopAllPage
            ? () => {
                clearAll();
                showResults();
              }
            : undefined
        }
      />

      {heading && (
        <h2 className="mb-6 text-center font-sans text-[18px] font-bold uppercase tracking-[0.14em] md:text-[22px]">
          {heading}
        </h2>
      )}

      <div
        ref={resultsRef}
        className="mb-6 grid scroll-mt-28 grid-cols-[1fr_auto_1fr] items-center gap-3 border-b border-border pb-4 md:scroll-mt-36"
      >
        <button
          type="button"
          onClick={() => {
            if (window.matchMedia("(min-width: 1024px)").matches) {
              document.getElementById("listing-filters")?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
            } else {
              setDrawerOpen(true);
            }
          }}
          className="flex items-center gap-2 justify-self-start text-[12px] uppercase tracking-[0.14em]"
        >
          <SlidersHorizontal className="h-4 w-4" strokeWidth={1.5} />
          Filter{activeCount > 0 && ` (${activeCount})`}
          <span aria-hidden>&gt;</span>
        </button>
        <p className="text-center text-[12px] uppercase tracking-[0.14em]" aria-live="polite">
          {total} {total === 1 ? "product" : "products"}
          {pending && <span className="ml-2 normal-case tracking-normal">Updating…</span>}
        </p>
        <label className="relative flex items-center gap-1 justify-self-end text-[12px] uppercase tracking-[0.14em]">
          <span className="sr-only">Sort</span>
          {SORT_OPTIONS.find((o) => o.value === state.sort)?.label ?? "Sort"}
          <ChevronDown className="h-3.5 w-3.5" strokeWidth={1.5} />
          <select
            aria-label="Sort products"
            value={state.sort}
            onChange={(e) => navigate({ ...state, sort: e.target.value as ListingSort, page: 1 })}
            className="absolute inset-0 cursor-pointer opacity-0"
          >
            {SORT_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {activeCount > 0 && (
        <div className="mb-6 flex flex-wrap items-center gap-2">
          {(["category", "colour", "fabric"] as const).flatMap((key) =>
            filters[key].map((value) => (
              <Chip
                key={`${key}-${value}`}
                label={key === "category" ? categoryLabel(value) : attributeLabel(value)}
                onRemove={() => toggle(key, value)}
              />
            ))
          )}
          {filters.size.map((code) => (
            <Chip key={`size-${code}`} label={`Size ${code}`} onRemove={() => toggleSize(code)} />
          ))}
          {filters.inStock && (
            <Chip label="In stock" onRemove={() => setFilters({ inStock: false })} />
          )}
          {(filters.priceMin !== null || filters.priceMax !== null) && (
            <Chip
              label={`${filters.priceMin !== null ? formatPrice(filters.priceMin) : "Any"} – ${
                filters.priceMax !== null ? formatPrice(filters.priceMax) : "Any"
              }`}
              onRemove={() => setFilters({ priceMin: null, priceMax: null })}
            />
          )}
          <button type="button" onClick={clearAll} className={cn(textAction, "ml-1")}>
            Clear all
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[230px_1fr]">
        <aside id="listing-filters" className="hidden max-h-[calc(100vh-9rem)] self-start overflow-y-auto pr-3 lg:sticky lg:top-32 lg:block">
          {filterPanel(true)}
        </aside>

        <div className={cn("transition-opacity duration-200", pending && "opacity-60")}>
          {products.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-4 py-16 text-center">
              <h2 className="mb-3 font-serif text-[22px] tracking-[0.04em] md:text-[26px]">No products found</h2>
              <p className="mb-8 max-w-md text-[13px] leading-relaxed text-muted">
                Try adjusting your filters or explore another collection.
              </p>
              <button type="button" onClick={clearAll} className={cn(btnPrimary, "h-11 px-8")}>
                Clear Filters
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-x-1 gap-y-7 md:grid-cols-3 md:gap-x-1.5 lg:gap-y-9 2xl:grid-cols-4">
                {cells}
              </div>
              {products.length < total && (
                <div className="mt-14 flex flex-col items-center gap-3">
                  <p className={eyebrow}>
                    Showing {products.length} of {total}
                  </p>
                  <div className="h-[2px] w-48 overflow-hidden bg-border" aria-hidden>
                    <div
                      className="h-full bg-charcoal transition-all duration-500"
                      style={{ width: `${Math.round((products.length / total) * 100)}%` }}
                    />
                  </div>
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => navigate({ ...state, page: state.page + 1 })}
                    className={cn(btnOutline, "mt-1 h-11 px-10")}
                  >
                    {pending ? (
                      <span className="inline-flex items-center gap-2">
                        <Spinner /> Loading
                      </span>
                    ) : (
                      "Load More"
                    )}
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Mobile: sticky Filter | Sort bar at the bottom of the screen */}
      <div data-listing-bar className="fixed inset-x-0 bottom-[calc(3.75rem+env(safe-area-inset-bottom))] z-40 grid grid-cols-2 border-t border-border bg-ivory md:bottom-0 md:pb-[env(safe-area-inset-bottom)] lg:hidden">
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          className="flex items-center justify-center gap-2 border-r border-border py-3.5 text-[11px] uppercase tracking-[0.2em]"
        >
          <SlidersHorizontal className="h-4 w-4" strokeWidth={1.5} />
          Filter{activeCount > 0 && ` (${activeCount})`}
        </button>
        <label className="relative flex items-center justify-center gap-2 py-3.5 text-[11px] uppercase tracking-[0.2em]">
          <ArrowUpDown className="h-4 w-4" strokeWidth={1.5} />
          {SORT_OPTIONS.find((o) => o.value === state.sort)?.label ?? "Sort"}
          <select
            aria-label="Sort products"
            value={state.sort}
            onChange={(e) => navigate({ ...state, sort: e.target.value as ListingSort, page: 1 })}
            className="absolute inset-0 opacity-0"
          >
            {SORT_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <AnimatePresence>
        {drawerOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <motion.button
              type="button"
              className="absolute inset-0 bg-charcoal/40"
              aria-label="Close filters"
              onClick={() => setDrawerOpen(false)}
              initial={reduce ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
            />
            <motion.aside
              className="absolute left-0 top-0 flex h-full w-[min(100%,340px)] flex-col bg-ivory"
              initial={reduce ? false : { x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            >
              <div className="flex items-center justify-between border-b border-border px-5 py-4">
                <h3 className="font-serif text-[18px] tracking-[0.04em]">Filters</h3>
                <button type="button" aria-label="Close" onClick={() => setDrawerOpen(false)} className="p-1 hover:text-terracotta">
                  <X className="h-5 w-5" strokeWidth={1.5} />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto px-5 py-4">{filterPanel(false)}</div>
              <div className="border-t border-border p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  className={cn(btnPrimary, "h-12 w-full")}
                >
                  Show {total} Results
                </button>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

/**
 * Min / max inputs that apply on Enter or blur (not on every keystroke).
 * The parent remounts it (key) when the applied range changes.
 */
function PriceRange({
  min,
  max,
  onApply,
}: {
  min: number | null;
  max: number | null;
  onApply: (min: number | null, max: number | null) => void;
}) {
  const [low, setLow] = useState(min?.toString() ?? "");
  const [high, setHigh] = useState(max?.toString() ?? "");

  const apply = () => {
    const toNumber = (v: string) => (v.trim() === "" ? null : Math.max(0, Math.floor(Number(v))));
    const nextLow = toNumber(low);
    const nextHigh = toNumber(high);
    if (Number.isNaN(nextLow) || Number.isNaN(nextHigh)) return;
    if (nextLow === min && nextHigh === max) return;
    onApply(nextLow, nextHigh);
  };

  return (
    <form
      className="flex items-center gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        apply();
      }}
    >
      <input
        type="number"
        inputMode="numeric"
        min={0}
        placeholder="Min"
        aria-label="Minimum price"
        className={cn(fieldInput, "px-2.5 py-2")}
        value={low}
        onChange={(e) => setLow(e.target.value)}
        onBlur={apply}
      />
      <span className="text-muted">–</span>
      <input
        type="number"
        inputMode="numeric"
        min={0}
        placeholder="Max"
        aria-label="Maximum price"
        className={cn(fieldInput, "px-2.5 py-2")}
        value={high}
        onChange={(e) => setHigh(e.target.value)}
        onBlur={apply}
      />
      <button type="submit" className="sr-only">
        Apply price
      </button>
    </form>
  );
}

/** Collapsible filter group: tracked caps title with a plus / minus (native details). */
function FilterGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <details open className="group/fg border-b border-border py-4">
      <summary className="flex cursor-pointer list-none items-center justify-between text-[11px] uppercase tracking-[0.3em] [&::-webkit-details-marker]:hidden">
        {title}
        <Plus className="h-3.5 w-3.5 group-open/fg:hidden" strokeWidth={1.5} />
        <Minus className="hidden h-3.5 w-3.5 group-open/fg:block" strokeWidth={1.5} />
      </summary>
      <div className="mt-4 max-h-72 space-y-2.5 overflow-y-auto pr-1">{children}</div>
    </details>
  );
}

function CheckRow({
  label,
  count,
  checked,
  onChange,
}: {
  label: string;
  count?: number;
  checked: boolean;
  onChange: () => void;
}) {
  return (
    <label className="flex cursor-pointer items-center gap-2.5 text-[12.5px]">
      <input type="checkbox" checked={checked} onChange={onChange} className="h-3.5 w-3.5 accent-terracotta" />
      <span className="flex-1">{label}</span>
      {count !== undefined && <span className="text-[11px] text-muted">{count}</span>}
    </label>
  );
}

function Chip({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <button
      type="button"
      onClick={onRemove}
      className="inline-flex items-center gap-1.5 border border-border bg-white px-2.5 py-1.5 text-[11px] transition-colors hover:border-charcoal"
    >
      {label}
      <X className="h-3 w-3" />
    </button>
  );
}
