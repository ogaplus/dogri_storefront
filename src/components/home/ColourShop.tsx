"use client";

import Link from "next/link";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Palette } from "lucide-react";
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

type Band = { id: string; label: (fmt: (n: number) => string) => string; test: (p: number) => boolean };

const ALL_PRICES: Band = { id: "all", label: () => "All prices", test: () => true };

/** "₹3,000–₹3,899/-": the "/-" suffix belongs once, at the end of a range. */
const bare = (s: string) => s.replace(/\s*\/-$/, "");

/**
 * Price bands in INR (what the store prices in), cut from the prices actually on sale so no pill is
 * ever empty: up to three bands split near the thirds, on round numbers (500s, else 100s).
 * Labels follow the shopper's display currency.
 */
function priceBands(prices: number[]): Band[] {
  const sorted = prices.filter((n) => n > 0).sort((a, b) => a - b);
  if (sorted.length < 3) return [ALL_PRICES];
  const min = sorted[0];
  const max = sorted[sorted.length - 1];
  const at = (q: number) => sorted[Math.floor(q * (sorted.length - 1))];
  let cuts: number[] = [];
  for (const step of [500, 100]) {
    cuts = [...new Set([at(1 / 3), at(2 / 3)].map((v) => Math.round(v / step) * step))]
      .filter((c) => c > min && c <= max)
      .sort((a, b) => a - b);
    if (cuts.length === 2) break;
  }
  const bands: Band[] = cuts.map((c, i) => {
    if (i === 0) return { id: `u${c}`, label: (fmt) => `Under ${fmt(c)}`, test: (p) => p < c };
    const prev = cuts[i - 1];
    return { id: `${prev}-${c}`, label: (fmt) => `${bare(fmt(prev))}–${fmt(c - 1)}`, test: (p) => p >= prev && p < c };
  });
  const last = cuts[cuts.length - 1];
  if (last !== undefined) bands.push({ id: `${last}+`, label: (fmt) => `${fmt(last)} & above`, test: (p) => p >= last });
  return [ALL_PRICES, ...bands.filter((b) => sorted.some(b.test))];
}

/** Cards per screenful; "Show more" adds another. */
const PAGE = 8;

/** The "All" swatch: every family's colour around one wheel. */
const ALL_SWATCH = "conic-gradient(#e7a3b0,#d4473f,#e3a72f,#9fbf6a,#4aa6b8,#6a5acd,#e7a3b0)";

/** Colour swatches shown in the row; the rest open from the palette button. */
const VISIBLE_COLOURS = 4;

/** One round colour swatch with its name underneath. */
function Swatch({
  family,
  on,
  onPick,
  small = false,
}: {
  family: ColourFamily;
  on: boolean;
  onPick: () => void;
  small?: boolean;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={on}
      onClick={onPick}
      className={cn("group flex flex-col items-center", small ? "gap-1.5" : "w-[3.4rem] gap-2.5 md:w-16")}
    >
      <span
        className={cn(
          "rounded-full shadow-[inset_0_0_0_3px_rgba(255,255,255,0.55),0_8px_18px_rgba(46,36,34,0.14)] transition-transform duration-300 group-hover:-translate-y-1",
          small ? "h-9 w-9" : "h-11 w-11 md:h-14 md:w-14",
          on && "scale-110 ring-[1.5px] ring-charcoal ring-offset-[3px] ring-offset-ivory"
        )}
        style={{ background: family.hex || ALL_SWATCH }}
      />
      <span
        className={cn(
          "uppercase tracking-[0.14em] transition-colors",
          small ? "text-[9px]" : "text-[9.5px] tracking-[0.1em] sm:text-[10px] sm:tracking-[0.14em] md:text-[11px]",
          on ? "font-bold text-charcoal" : "text-charcoal/65 group-hover:text-terracotta"
        )}
      >
        {family.name}
      </span>
    </button>
  );
}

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
  const bands = useMemo(() => priceBands(products.map((p) => p.priceFrom)), [products]);
  const [shown, setShown] = useState(PAGE);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const paletteRef = useRef<HTMLDivElement>(null);
  const paletteId = useId();

  // Row: "All", the colours with the most styles, and the picked colour if it came from the palette.
  const ranked = useMemo(() => {
    const count = (id: string) => products.filter((p) => p.family === id).length;
    return families.map((f, i) => ({ f, n: count(f.id), i })).sort((a, b) => b.n - a.n || a.i - b.i).map(({ f }) => f);
  }, [products, families]);
  const top = ranked.slice(0, VISIBLE_COLOURS);
  const rest = ranked.slice(VISIBLE_COLOURS);
  const pickedExtra = rest.find((f) => f.id === family);
  // A colour picked from the palette takes the last slot, so the row never grows or wraps.
  const row: ColourFamily[] = [
    { id: "all", name: "All", hex: "" },
    ...(pickedExtra ? [...top.slice(0, -1), pickedExtra] : top),
  ];

  const pick = (id: string) => {
    setFamily(id);
    setShown(PAGE);
    setPaletteOpen(false);
  };

  // Close the palette on a click outside it or on Escape.
  useEffect(() => {
    if (!paletteOpen) return;
    const onDown = (e: PointerEvent) => {
      if (!paletteRef.current?.contains(e.target as Node)) setPaletteOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPaletteOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [paletteOpen]);

  const matching = useMemo(() => {
    const test = (bands.find((b) => b.id === band) ?? ALL_PRICES).test;
    return products.filter((p) => (family === "all" || p.family === family) && test(p.priceFrom));
  }, [products, family, band, bands]);

  if (products.length === 0) return null;

  return (
    <section data-tone="ivory" className="bg-ivory py-14 md:py-20">
      <div className="container-premium">
        <SectionTitle center kicker="Shop by colour" title="Pick a colour" />

        {/* z-30: the open palette sits above the price bar and product grid below. */}
        <Reveal className="relative z-30 mt-8 md:mt-10">
          <div ref={paletteRef} className="relative">
          <div role="radiogroup" aria-label="Colour" className="flex flex-wrap justify-center gap-x-1.5 gap-y-5 sm:gap-x-5">
            {row.map((f) => (
              <Swatch key={f.id} family={f} on={family === f.id} onPick={() => pick(f.id)} />
            ))}
            {rest.length > 0 && (
                <button
                  type="button"
                  aria-expanded={paletteOpen}
                  aria-controls={paletteId}
                  aria-label="More colours"
                  onClick={() => setPaletteOpen((open) => !open)}
                  className="group flex w-[3.4rem] flex-col items-center gap-2.5 md:w-16"
                >
                  <span
                    className={cn(
                      "grid h-11 w-11 place-items-center rounded-full border border-border bg-white text-charcoal/70 transition-transform duration-300 group-hover:-translate-y-1 group-hover:text-terracotta md:h-14 md:w-14",
                      paletteOpen && "ring-[1.5px] ring-charcoal ring-offset-[3px] ring-offset-ivory"
                    )}
                  >
                    <Palette className="h-5 w-5 md:h-6 md:w-6" strokeWidth={1.5} aria-hidden />
                  </span>
                  <span className="text-[9.5px] uppercase tracking-[0.1em] text-charcoal/65 transition-colors group-hover:text-terracotta sm:text-[10px] sm:tracking-[0.14em] md:text-[11px]">
                    More
                  </span>
                </button>
            )}
          </div>
          {paletteOpen && (
            <div
              id={paletteId}
              className="absolute left-1/2 top-full z-20 mt-4 w-[min(21rem,calc(100vw-2rem))] -translate-x-1/2 rounded-2xl border border-border bg-white p-5 shadow-[0_18px_40px_-18px_rgba(46,36,34,0.35)]"
            >
              <p className="mb-4 text-center text-[10px] font-bold uppercase tracking-[0.18em] text-charcoal/70">More colours</p>
              <div role="radiogroup" aria-label="More colours" className="grid grid-cols-4 gap-x-2 gap-y-4">
                {rest.map((f) => (
                  <Swatch key={f.id} family={f} on={family === f.id} onPick={() => pick(f.id)} small />
                ))}
              </div>
            </div>
          )}
          </div>
        </Reveal>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-white/60 p-2.5 md:mt-10 md:p-3">
          <div className="flex flex-wrap gap-2">
            {bands.map((b) => {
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
