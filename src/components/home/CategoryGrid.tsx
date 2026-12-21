import Link from "next/link";
import { ScrollIn } from "@/components/motion/ScrollIn";
import { StoreImage } from "@/components/ui/StoreImage";
import type { PublicImage } from "@/types";

export interface CategoryTile {
  href: string;
  title: string;
  note: string;
  image: PublicImage | null;
}

/**
 * Category tiles right under the hero: a portrait photo with the collection name in small
 * uppercase letters and a "View all" link beneath it. Driven by the store's collections.
 */
export function CategoryGrid({ tiles }: { tiles: CategoryTile[] }) {
  if (tiles.length === 0) return null;

  return (
    <section aria-labelledby="home-categories" data-tone="ivory" className="bg-ivory pb-3 pt-7 md:pb-4 md:pt-8">
      <h2 id="home-categories" className="sr-only">
        Shop by category
      </h2>
      <div className="container-premium">
        <ul className="flex flex-wrap justify-center gap-x-3 gap-y-8 md:gap-x-5">
          {tiles.map((tile, i) => (
            <li
              key={tile.href}
              className="w-[calc((100%_-_0.75rem)/2)] md:w-[calc((100%_-_2.5rem)/3)] lg:w-[calc((100%_-_6.25rem)/6)]"
            >
              <ScrollIn delay={(i % 6) * 0.07}>
                <Link href={tile.href} className="group block text-center">
                  <span className="sa-wipe sa-zoom relative block aspect-[4/5] overflow-hidden bg-sand">
                    {tile.image && (
                      <StoreImage
                        src={tile.image.url}
                        alt={tile.image.alt || tile.title}
                        fill
                        sizes="(max-width: 767px) 50vw, (max-width: 1023px) 33vw, 16vw"
                        className="object-cover object-[center_25%] transition-transform duration-[900ms] ease-out group-hover:scale-[1.04]"
                      />
                    )}
                  </span>
                  <span className="sa-fade [--sa-after:0.45s] label-caps mt-4 block text-[12px] leading-snug text-charcoal md:text-[13px]">
                    {tile.title}
                  </span>
                  <span className="sa-fade [--sa-after:0.55s] mt-1.5 inline-block border-b border-transparent pb-0.5 text-[11px] uppercase tracking-[0.16em] text-muted transition-colors group-hover:border-terracotta group-hover:text-terracotta">
                    View all
                  </span>
                </Link>
              </ScrollIn>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
