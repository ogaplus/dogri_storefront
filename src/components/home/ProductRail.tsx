import { ProductCarousel } from "@/components/home/ProductCarousel";
import { ViewAllLink } from "@/components/home/ViewAllLink";
import { Reveal } from "@/components/motion/Motion";
import { SectionTitle } from "@/components/ui/SectionTitle";
import type { Cta } from "@/lib/dogri/links";
import type { ProductCard as ProductCardData } from "@/types";

interface ProductRailProps {
  title: string;
  eyebrow?: string;
  products: ProductCardData[];
  viewAll: Cta | null;
}

/** One Studio product section: centred title, a row of cards, then "View all". */
export function ProductRail({ title, eyebrow, products, viewAll }: ProductRailProps) {
  if (products.length === 0) return null;

  return (
    <section className="bg-ivory py-12 md:py-16">
      <div className="container-premium">
        <SectionTitle center kicker={eyebrow} title={title || "Featured"} />
        <Reveal className="mt-8 md:mt-10">
          <ProductCarousel products={products} />
        </Reveal>
        <ViewAllLink cta={viewAll} />
      </div>
    </section>
  );
}
