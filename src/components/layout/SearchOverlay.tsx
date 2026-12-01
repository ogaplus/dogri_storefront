"use client";

import Link from "next/link";
import { Search, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import { ProductThumb } from "@/components/search/ProductThumb";
import { SearchDiscover } from "@/components/search/SearchDiscover";
import { useSearchDiscover } from "@/components/search/use-search-discover";
import { fetchCards } from "@/lib/dogri/use-product-lines";
import { useUIStore } from "@/store/ui-store";
import type { ProductCard } from "@/types";
import { useFormatPrice } from "@/lib/use-price";
import { useListingPrice } from "@/lib/use-international";

export function SearchOverlay() {
  const formatPrice = useFormatPrice();
  const listingPrice = useListingPrice();
  const open = useUIStore((s) => s.searchOpen);
  const setOpen = useUIStore((s) => s.setSearchOpen);
  const [query, setQuery] = useState("");
  const router = useRouter();
  const reduce = useReducedMotion();

  const [results, setResults] = useState<{ query: string; items: ProductCard[] }>({
    query: "",
    items: [],
  });
  const trimmed = query.trim();
  const suggestions = results.query === trimmed ? results.items : [];
  const searched = trimmed !== "" && results.query === trimmed;
  const discover = useSearchDiscover(open);

  // Debounced suggestions from the website's search route.
  useEffect(() => {
    if (!trimmed) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      fetchCards(`/api/search?limit=6&q=${encodeURIComponent(trimmed)}`, controller.signal)
        .then((items) => setResults({ query: trimmed, items }))
        .catch(() => {
          if (!controller.signal.aborted) setResults({ query: trimmed, items: [] });
        });
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [trimmed]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [open, setOpen]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    setOpen(false);
    router.push(`/search?q=${encodeURIComponent(query.trim())}`);
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[70]">
          <motion.button
            type="button"
            aria-label="Close search overlay"
            tabIndex={-1}
            className="absolute inset-0 bg-charcoal/45"
            onClick={() => setOpen(false)}
            initial={reduce ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Search"
            className="absolute inset-x-0 top-0 max-h-[92vh] overflow-y-auto border-b border-border bg-ivory"
            initial={reduce ? false : { opacity: 0, y: -24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="container-premium pb-10 pt-5 md:pb-14 md:pt-8">
              <form
                onSubmit={submit}
                role="search"
                className="mx-auto flex max-w-3xl items-center gap-2 border-b border-charcoal/40 transition-colors focus-within:border-charcoal"
              >
                <button
                  type="submit"
                  aria-label="Submit search"
                  className="grid h-12 w-9 shrink-0 place-items-center transition-colors hover:text-terracotta"
                >
                  <Search className="h-5 w-5" strokeWidth={1.3} />
                </button>
                <input
                  autoFocus
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search by name, fabric or colour"
                  className="h-12 min-w-0 flex-1 bg-transparent text-[15px] tracking-[0.04em] outline-none! shadow-none! placeholder:text-muted [&::-webkit-search-cancel-button]:hidden"
                  aria-label="Search products"
                />
                <button
                  type="button"
                  aria-label="Close search"
                  onClick={() => setOpen(false)}
                  className="grid h-12 w-10 shrink-0 place-items-center transition-colors hover:text-terracotta"
                >
                  <X className="h-5 w-5" strokeWidth={1.3} />
                </button>
              </form>

              {suggestions.length > 0 && (
                <div className="mx-auto mt-9 max-w-5xl">
                  <div className="mb-5 flex items-baseline justify-between gap-4">
                    <p className="label-caps text-[11px] tracking-[0.2em] text-muted">Suggestions</p>
                    <Link
                      href={`/search?q=${encodeURIComponent(trimmed)}`}
                      onClick={() => setOpen(false)}
                      className="label-caps text-[11px] tracking-[0.2em] underline decoration-charcoal/30 underline-offset-[6px] transition-colors hover:text-terracotta hover:decoration-terracotta"
                    >
                      View all
                    </Link>
                  </div>
                  <ul className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 lg:grid-cols-6 lg:gap-x-4">
                    {suggestions.map((product) => (
                      <li key={product.handle}>
                        <Link
                          href={`/products/${product.handle}`}
                          onClick={() => setOpen(false)}
                          className="group block"
                        >
                          <div className="relative aspect-[3/4] img-skeleton overflow-hidden bg-sand">
                            <ProductThumb
                              image={product.image}
                              title={product.title}
                              className="group-hover:scale-[1.03]"
                              sizes="(min-width: 1024px) 160px, (min-width: 640px) 30vw, 46vw"
                            />
                          </div>
                          <p className="label-caps mt-3 text-[11px] leading-snug tracking-[0.12em] transition-colors group-hover:text-terracotta">
                            {product.title}
                          </p>
                          <p className="mt-1 text-[12px] text-muted">{formatPrice(listingPrice(product.handle, product.priceFrom))}</p>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {!trimmed && discover && <SearchDiscover data={discover} onNavigate={() => setOpen(false)} />}

              {searched && suggestions.length === 0 && (
                <p className="mt-10 text-center text-[13px] text-muted">
                  No matches for &ldquo;{trimmed}&rdquo;
                </p>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
