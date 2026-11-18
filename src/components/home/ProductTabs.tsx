"use client";

import { useId, useRef, useState } from "react";
import { ProductCarousel } from "@/components/home/ProductCarousel";
import { ViewAllLink } from "@/components/home/ViewAllLink";
import { Reveal } from "@/components/motion/Motion";
import type { WashTone } from "@/components/motion/tones";
import type { Cta } from "@/lib/dogri/links";
import { cn } from "@/lib/utils";
import type { ProductCard as ProductCardData } from "@/types";

export interface ProductTab {
  label: string;
  products: ProductCardData[];
  viewAll: Cta | null;
}

/**
 * Several product sections that Studio placed back to back, shown as one block: the section
 * names are the tabs (as on the reference site's "Bestsellers / Ready to Ship"), and each tab
 * keeps its own products and "View all" link.
 */
export function ProductTabs({ tabs, title, tone = "ivory" }: { tabs: ProductTab[]; title?: string; tone?: WashTone }) {
  const [active, setActive] = useState(0);
  const base = useId();
  const list = useRef<HTMLDivElement>(null);
  const tab = tabs[Math.min(active, tabs.length - 1)];

  const onKeyDown = (e: React.KeyboardEvent) => {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = (active + step + tabs.length) % tabs.length;
    setActive(next);
    list.current?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next]?.focus();
  };

  return (
    <section data-tone={tone} className="bg-ivory py-12 md:py-16">
      <div className="container-premium">
        <Reveal className="flex flex-col items-center text-center">
          {title && <h2 className="mb-4 font-serif text-[18px] uppercase tracking-[0.14em] md:text-[22px]">{title}</h2>}
          <div
            ref={list}
            role="tablist"
            aria-label={title || "Products"}
            onKeyDown={onKeyDown}
            className="flex max-w-full flex-wrap justify-center gap-x-6 gap-y-1 md:gap-x-9"
          >
            {tabs.map((t, i) => {
              const on = i === active;
              return (
                <button
                  key={`${t.label}-${i}`}
                  id={`${base}-tab-${i}`}
                  type="button"
                  role="tab"
                  aria-selected={on}
                  aria-controls={`${base}-panel`}
                  tabIndex={on ? 0 : -1}
                  onClick={() => setActive(i)}
                  className={cn(
                    "border-b py-1.5 font-serif text-[15px] uppercase leading-snug tracking-[0.14em] transition-colors sm:text-[18px] md:text-[22px]",
                    on ? "border-terracotta text-charcoal" : "border-transparent text-charcoal/45 hover:text-terracotta"
                  )}
                >
                  {t.label}
                </button>
              );
            })}
          </div>
        </Reveal>
        <div
          key={active}
          id={`${base}-panel`}
          role="tabpanel"
          aria-labelledby={`${base}-tab-${active}`}
          className="animate-fade-in mt-8 md:mt-10"
        >
          <ProductCarousel products={tab.products} />
          <ViewAllLink cta={tab.viewAll} />
        </div>
      </div>
    </section>
  );
}
