"use client";

import { ProductCard } from "@/components/product/ProductCard";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { useProductLines } from "@/lib/dogri/use-product-lines";
import { useUIStore } from "@/store/ui-store";
import { useHydrated } from "@/lib/use-hydrated";

export function RecentlyViewed({ excludeHandle }: { excludeHandle?: string }) {
  const viewed = useUIStore((s) => s.recentlyViewed);
  // Read the persisted list only after hydration so server and client HTML match.
  const mounted = useHydrated();

  const handles = mounted ? viewed.filter((h) => h !== excludeHandle).slice(0, 4) : [];
  const { lines } = useProductLines(handles);
  const ordered = handles
    .map((handle) => lines.find((line) => line.handle === handle))
    .filter((line) => line !== undefined);

  if (ordered.length === 0) return null;

  return (
    <section className="border-t border-border bg-ivory py-12 md:py-16">
      <div className="container-premium">
        <SectionTitle center title="Recently viewed" />
        <div className="mt-8 grid grid-cols-2 gap-x-1 gap-y-7 md:mt-10 md:gap-x-1.5 lg:grid-cols-4">
          {ordered.map((product) => (
            <ProductCard key={product.handle} product={product} />
          ))}
        </div>
      </div>
    </section>
  );
}
