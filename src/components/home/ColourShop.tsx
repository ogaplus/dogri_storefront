"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Reveal } from "@/components/motion/Motion";
import { ProductCard } from "@/components/product/ProductCard";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import { cn } from "@/lib/utils";
import { useFormatPrice } from "@/lib/use-price";
import type { ProductCard as ProductCardData } from "@/types";

export interface ColourFamily {
  id: string;
  name: string;
  hex: string;
}

/** Price bands in INR (what the store prices in); labels follow the shopper's display currency. */
const BANDS: { id: string; label: (fmt: (n: number) => string) => string; test: (p: number) => boolean }[] = [
  { id: "all", label: () => "All prices", test: () => true },
  { id: "u1000", label: (fmt) => `Under ${fmt(1000)}`, test: (p) => p < 1000 },
  { id: "1000", label: (fmt) => `${fmt(1000)}–${fmt(1499)}`, test: (p) => p >= 1000 && p < 1500 },
  { id: "1500", label: (fmt) => `${fmt(1500)}+`, test: (p) => p >= 1500 },
];

/** Cards per screenful; "Show more" adds another. */
const PAGE = 8;

/** The "All" swatch: every family's colour around one wheel. */
const ALL_SWATCH = "conic-gradient(#e7a3b0,#d4473f,#e3a72f,#9fbf6a,#4aa6b8,#6a5acd,#e7a3b0)";

/**
 * "Shop by colour": a row of colour swatches and price pills; picking either re-arranges the
 * product grid below to match (with a count), then "Show more" and "Browse everything".
 */
export function ColourShop({
  products,
  families,
}: {
  products: (ProductCardData & { family: string })[];
  families: ColourFamily[];
}) {
  const reduce = useReducedMotion();
  const formatPrice = useFormatPrice();
  const [family, setFamily] = useState("all");
  const [band, setBand] = useState("all");
  const [shown, setShown] = useState(PAGE);

  const matching = useMemo(() => {
    const test = BANDS.find((b) => b.id === band)!.test;
    return products.filter((p) => (family === "all" || p.family === family) && test(p.priceFrom));
  }, [products, family, band]);

  if (products.length === 0) return null;

  return (
    <section data-tone="ivory" className="bg-ivory py-14 md:py-20">
      <div className="container-premium">
        <SectionTitle center kicker="Shop by colour" title="Pick a colour" />

        <Reveal className="mt-8 md:mt-10">
          <div role="radiogroup" aria-label="Colour" className="flex flex-wrap justify-center gap-x-3 gap-y-5 sm:gap-x-5">
            {[{ id: "all", name: "All", hex: "" }, ...families].map((f) => {
              const on = family === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => {
                    setFamily(f.id);
                    setShown(PAGE);
                  }}
                  className="group flex w-14 flex-col items-center gap-2.5 md:w-16"
                >
                  <span
                    className={cn(
                      "h-11 w-11 rounded-full shadow-[inset_0_0_0_3px_rgba(255,255,255,0.55),0_8px_18px_rgba(46,36,34,0.14)] transition-transform duration-300 group-hover:-translate-y-1 md:h-14 md:w-14",
                      on && "scale-110 ring-[1.5px] ring-charcoal ring-offset-[3px] ring-offset-ivory"
                    )}
                    style={{ background: f.hex || ALL_SWATCH }}
                  />
                  <span
                    className={cn(
                      "text-[10px] uppercase tracking-[0.14em] transition-colors md:text-[11px]",
                      on ? "font-bold text-charcoal" : "text-charcoal/65 group-hover:text-terracotta"
                    )}
                  >
                    {f.name}
                  </span>
                </button>
              );
            })}
          </div>
        </Reveal>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-white/60 p-2.5 md:mt-10 md:p-3">
          <div className="flex flex-wrap gap-2">
            {BANDS.map((b) => {
              const on = band === b.id;
              return (
                <button
                  key={b.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => {
                    setBand(b.id);
                    setShown(PAGE);
                  }}
                  className={cn(
                    "h-9 rounded-full border px-4 text-[12px] tracking-[0.04em] transition-colors md:text-[13px]",
                    on
                      ? "border-charcoal bg-charcoal font-bold text-ivory"
                      : "border-charcoal/15 bg-white text-charcoal hover:border-charcoal"
                  )}
                >
                  {b.label(formatPrice)}
                </button>
              );
            })}
          </div>
          <p className="pr-2 text-[12px] font-bold uppercase tracking-[0.14em] text-charcoal md:text-[13px]" aria-live="polite">
            {matching.length} {matching.length === 1 ? "style" : "styles"}
          </p>
        </div>

        <motion.div
          layout={!reduce}
          className="mt-6 grid grid-cols-2 gap-x-1 gap-y-6 md:mt-8 md:grid-cols-3 md:gap-x-1.5 md:gap-y-8 2xl:grid-cols-4"
        >
          <AnimatePresence mode="popLayout" initial={false}>
            {matching.slice(0, shown).map((p) => (
              <motion.div
                key={p.handle}
                layout={!reduce}
                initial={reduce ? false : { opacity: 0, scale: 0.94, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={reduce ? undefined : { opacity: 0, scale: 0.94 }}
                transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
              >
                <ProductCard product={p} />
              </motion.div>
            ))}
          </AnimatePresence>
        </motion.div>

        {matching.length === 0 && (
          <p className="py-12 text-center text-[13px] uppercase tracking-[0.14em] text-muted">
            Nothing in this colour and price yet. Try another.
          </p>
        )}

        <div className="mt-10 flex flex-wrap justify-center gap-3">
          {matching.length > shown && (
            <button
              type="button"
              onClick={() => setShown((s) => s + PAGE)}
              className="h-11 rounded-full border border-charcoal px-8 text-[11px] font-bold uppercase tracking-[0.2em] transition-colors hover:bg-charcoal hover:text-ivory"
            >
              Show more
            </button>
          )}
          <Link
            href="/collections/all"
            className="inline-flex h-11 items-center rounded-full bg-terracotta px-8 text-[11px] font-bold uppercase tracking-[0.2em] text-white transition-colors hover:bg-terracotta-dark"
          >
            Browse everything →
          </Link>
        </div>
      </div>
    </section>
  );
}
