"use client";

import Link from "next/link";
import { StoreImage } from "@/components/ui/StoreImage";
import type { DiscoverData } from "@/components/search/use-search-discover";

/** Search overlay before anything is typed: popular categories as hairline chips and collections as photo tiles. */
export function SearchDiscover({ data, onNavigate }: { data: DiscoverData; onNavigate: () => void }) {
  const { categories, collections } = data;
  return (
    <div className="mx-auto mt-9 max-w-5xl space-y-10">
      {categories.length > 0 && (
        <section aria-labelledby="popular-categories">
          <p id="popular-categories" className="label-caps mb-4 text-[11px] tracking-[0.2em] text-muted">
            Popular categories
          </p>
          <ul className="scrollbar-hide -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:gap-2.5 sm:overflow-visible sm:px-0">
            {categories.map((category) => (
              <li key={category.value} className="shrink-0">
                <Link
                  href={category.href}
                  onClick={onNavigate}
                  className="label-caps inline-flex h-10 items-center border border-charcoal/30 px-5 text-[11px] tracking-[0.16em] transition-colors hover:border-charcoal hover:bg-charcoal hover:text-ivory"
                >
                  {category.label}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {collections.length > 0 && (
        <section aria-labelledby="explore-collections">
          <p id="explore-collections" className="label-caps mb-5 text-[11px] tracking-[0.2em] text-muted">
            Explore collections
          </p>
          <ul className="scrollbar-hide -mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 sm:-mx-5 sm:scroll-px-5 sm:px-5 lg:mx-0 lg:grid lg:grid-flow-col lg:auto-cols-fr lg:gap-4 lg:overflow-visible lg:px-0">
            {collections.map((collection) => (
              <li key={collection.handle} className="w-[42%] max-w-[190px] shrink-0 snap-start sm:w-[30%] lg:w-auto lg:max-w-none">
                <Link href={collection.href} onClick={onNavigate} className="group block">
                  <span className="relative block aspect-[3/4] img-skeleton overflow-hidden bg-sand">
                    <StoreImage
                      src={collection.image.url}
                      alt=""
                      fill
                      sizes="(min-width: 1024px) 190px, 42vw"
                      className="img-fashion transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                  </span>
                  <span className="label-caps mt-3 block text-[11px] leading-snug tracking-[0.12em] transition-colors group-hover:text-terracotta">
                    {collection.title}
                  </span>
                  <span className="mt-1 block text-[12px] text-muted">
                    {collection.productCount} {collection.productCount === 1 ? "piece" : "pieces"}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
