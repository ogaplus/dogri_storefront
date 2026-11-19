"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useCallback, useRef, useState } from "react";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import { ScrollIn } from "@/components/motion/ScrollIn";
import { ProductCard } from "@/components/product/ProductCard";
import { cn } from "@/lib/utils";
import type { ProductCard as ProductCardData } from "@/types";
import { spreadLookalikes } from "@/lib/spread";

/**
 * Row of product cards on a native scroll-snap track: two cards (and a peek of the third) on
 * phones, three on tablets, four on desktop, with square arrows when there is more to see.
 */
export function ProductCarousel({ products }: { products: ProductCardData[] }) {
  const track = useRef<HTMLUListElement>(null);
  const [edge, setEdge] = useState({ start: true, end: true });
  const reduce = useReducedMotion();

  const measure = useCallback(() => {
    const el = track.current;
    if (!el) return;
    const start = el.scrollLeft <= 2;
    const end = el.scrollLeft + el.clientWidth >= el.scrollWidth - 2;
    setEdge((prev) => (prev.start === start && prev.end === end ? prev : { start, end }));
  }, []);

  // Callback ref: measure once the track mounts and whenever its size changes.
  const attach = useCallback(
    (el: HTMLUListElement | null) => {
      track.current = el;
      if (!el) return;
      const observer = new ResizeObserver(measure);
      observer.observe(el);
      return () => observer.disconnect();
    },
    [measure]
  );

  const scrollByView = (dir: number) => {
    const el = track.current;
    if (!el) return;
    el.scrollBy({ left: dir * el.clientWidth * 0.92, behavior: reduce ? "auto" : "smooth" });
  };

  const arrow =
    "absolute top-[34%] z-10 hidden h-10 w-10 -translate-y-1/2 place-items-center border border-border bg-ivory/95 text-charcoal shadow-sm transition-colors hover:border-terracotta hover:bg-terracotta hover:text-ivory md:grid";

  return (
    <ScrollIn className="relative">
      {!edge.start && (
        <button type="button" aria-label="Previous products" onClick={() => scrollByView(-1)} className={cn(arrow, "-left-3 lg:-left-5")}>
          <ChevronLeft className="h-5 w-5" strokeWidth={1.4} />
        </button>
      )}
      {!edge.end && (
        <button type="button" aria-label="Next products" onClick={() => scrollByView(1)} className={cn(arrow, "-right-3 lg:-right-5")}>
          <ChevronRight className="h-5 w-5" strokeWidth={1.4} />
        </button>
      )}
      <ul
        ref={attach}
        onScroll={measure}
        className="flex snap-x snap-mandatory gap-[var(--gap)] overflow-x-auto overflow-y-hidden pb-1 [--gap:0.25rem] [scrollbar-width:none] md:[--gap:0.375rem] [&::-webkit-scrollbar]:hidden"
      >
        {spreadLookalikes(products).map((product, i) => (
          <li
            key={product.handle}
            style={{ "--sa-i": i } as React.CSSProperties}
            className="sa-rise w-[calc((100%-var(--gap))/1.6)] shrink-0 snap-start md:w-[calc((100%-2*var(--gap))/2.5)] lg:w-[calc((100%-3*var(--gap))/3.25)] 2xl:w-[calc((100%-3*var(--gap))/4)]"
          >
            <ProductCard product={product} />
          </li>
        ))}
      </ul>
    </ScrollIn>
  );
}
