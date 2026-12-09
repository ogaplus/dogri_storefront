import Link from "next/link";
import type { MouseEvent } from "react";
import { StoreImage } from "@/components/ui/StoreImage";
import type { CategoryTile } from "@/lib/dogri/menu";
import { cn } from "@/lib/utils";

interface Props {
  tiles: CategoryTile[];
  isActive: (tile: CategoryTile) => boolean;
  hrefFor: (tile: CategoryTile) => string;
  onSelect: (tile: CategoryTile) => void;
}

/**
 * Sub-category photo strip above a listing: one tile per category in the collection, a click
 * applies (or removes) that category filter. Scrolls sideways when the tiles don't fit.
 */
export function CategoryStrip({ tiles, isActive, hrefFor, onSelect }: Props) {
  if (tiles.length < 2) return null;

  const click = (event: MouseEvent<HTMLAnchorElement>, tile: CategoryTile) => {
    // Let new-tab / new-window clicks use the link; a plain click filters without a full navigation.
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    onSelect(tile);
  };

  return (
    <nav aria-label="Shop by category" className="mb-8 border-b border-border pb-8">
      <div className="scrollbar-hide -mx-4 snap-x overflow-x-auto px-4 min-[480px]:-mx-5 min-[480px]:px-5 md:mx-0 md:px-0">
      <ul className="mx-auto flex w-max gap-3 md:gap-5">
        {tiles.map((tile, index) => {
          const active = isActive(tile);
          return (
            <li key={tile.value} className="w-[104px] shrink-0 snap-start md:w-[132px]">
              <Link
                href={hrefFor(tile)}
                scroll={false}
                aria-current={active ? "true" : undefined}
                onClick={(event) => click(event, tile)}
                className="group flex h-full flex-col items-center text-center"
              >
                <span className="relative block aspect-[4/5] w-full img-skeleton overflow-hidden bg-sand">
                  <StoreImage
                    src={tile.image.url}
                    alt=""
                    fill
                    loading={index < 4 ? "eager" : undefined}
                    sizes="(max-width: 767px) 104px, 132px"
                    className="img-fashion transition-transform duration-700 ease-out group-hover:scale-[1.04]"
                  />
                  <span
                    aria-hidden
                    className={cn(
                      "absolute inset-0 border transition-colors duration-300",
                      active ? "border-terracotta" : "border-transparent"
                    )}
                  />
                </span>
                <span
                  className={cn(
                    "label-caps mt-3 block flex-1 text-[10.5px] leading-snug tracking-[0.14em] transition-colors group-hover:text-terracotta",
                    active ? "text-terracotta" : "text-charcoal"
                  )}
                >
                  {tile.label}
                </span>
                <span
                  className={cn(
                    "mt-1 inline-block border-b pb-0.5 text-[10.5px] uppercase tracking-[0.16em] transition-colors",
                    active ? "border-terracotta text-terracotta" : "border-transparent text-muted"
                  )}
                >
                  {tile.count} {tile.count === 1 ? "style" : "styles"}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      </div>
    </nav>
  );
}
