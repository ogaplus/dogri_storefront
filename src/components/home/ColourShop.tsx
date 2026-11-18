"use client";

import { useId, useRef, useState } from "react";
import { ProductCarousel } from "@/components/home/ProductCarousel";
import { ViewAllLink } from "@/components/home/ViewAllLink";
import { Reveal } from "@/components/motion/Motion";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { cn } from "@/lib/utils";
import type { ProductCard as ProductCardData } from "@/types";

export interface ColourGroup {
  id: string;
  name: string;
  products: ProductCardData[];
}

/**
 * "Shop by colour": colour names as tabs between two hairlines (as on the reference site), the
 * matching products in a row below and a "View all" link. Names only, no swatches, so the
 * section stays as quiet as the rest of the page.
 */
export function ColourShop({ groups }: { groups: ColourGroup[] }) {
  const [active, setActive] = useState(0);
  const base = useId();
  const list = useRef<HTMLDivElement>(null);
  if (groups.length === 0) return null;
  const group = groups[Math.min(active, groups.length - 1)];

  const onKeyDown = (e: React.KeyboardEvent) => {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = (active + step + groups.length) % groups.length;
    setActive(next);
    list.current?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next]?.focus();
  };

  return (
    <section data-tone="beige" className="bg-ivory py-12 md:py-16">
      <div className="container-premium">
        <SectionTitle center title="Shop by colour" />
        <Reveal className="mt-6 border-y border-border py-3 md:mt-8">
          <div
            ref={list}
            role="tablist"
            aria-label="Colour"
            onKeyDown={onKeyDown}
            className="flex flex-wrap justify-center gap-x-6 gap-y-1 md:gap-x-9"
          >
            {groups.map((g, i) => {
              const on = i === active;
              return (
                <button
                  key={g.id}
                  id={`${base}-tab-${i}`}
                  type="button"
                  role="tab"
                  aria-selected={on}
                  aria-controls={`${base}-panel`}
                  tabIndex={on ? 0 : -1}
                  onClick={() => setActive(i)}
                  className={cn(
                    "border-b py-1.5 font-serif text-[14px] uppercase tracking-[0.14em] transition-colors md:text-[16px]",
                    on ? "border-terracotta text-charcoal" : "border-transparent text-charcoal/45 hover:text-terracotta"
                  )}
                >
                  {g.name}
                </button>
              );
            })}
          </div>
        </Reveal>
        <div key={group.id} id={`${base}-panel`} role="tabpanel" aria-labelledby={`${base}-tab-${active}`} className="animate-fade-in mt-8 md:mt-10">
          <ProductCarousel products={group.products} />
          <ViewAllLink cta={{ label: "View all", href: "/collections/all" }} />
        </div>
      </div>
    </section>
  );
}
