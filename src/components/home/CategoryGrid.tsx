import Link from "next/link";
import { Reveal } from "@/components/motion/Motion";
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
    <section aria-labelledby="home-categories" className="bg-ivory py-12 md:py-16">
      <h2 id="home-categories" className="sr-only">
        Shop by category
      </h2>
      <div className="container-premium">
        <ul className="grid grid-cols-2 gap-x-3 gap-y-8 md:grid-cols-3 md:gap-x-5 lg:grid-cols-6">
          {tiles.map((tile, i) => (
            <li key={tile.href}>
              <Reveal delay={(i % 6) * 0.05}>
                <Link href={tile.href} className="group block text-center">
                  <span className="relative block aspect-[4/5] overflow-hidden bg-sand">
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
                  <span className="label-caps mt-4 block text-[12px] leading-snug text-charcoal md:text-[13px]">
                    {tile.title}
                  </span>
                  <span className="mt-1.5 inline-block border-b border-transparent pb-0.5 text-[11px] uppercase tracking-[0.16em] text-muted transition-colors group-hover:border-terracotta group-hover:text-terracotta">
                    View all
                  </span>
                </Link>
              </Reveal>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
