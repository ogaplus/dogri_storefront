import Link from "next/link";
import type { MouseEvent } from "react";
import type { CategoryTile } from "@/lib/dogri/menu";
import { cn } from "@/lib/utils";

interface Props {
  tiles: CategoryTile[];
  isActive: (tile: CategoryTile) => boolean;
  hrefFor: (tile: CategoryTile) => string;
  onSelect: (tile: CategoryTile) => void;
  shopAllHref: string;
  onShopAll?: () => void;
}

export function CategoryStrip({ tiles, isActive, hrefFor, onSelect, shopAllHref, onShopAll }: Props) {
  if (tiles.length < 2) return null;

  const click = (event: MouseEvent<HTMLAnchorElement>, select: () => void) => {
    // Let new-tab / new-window clicks use the link; a plain click filters without a full navigation.
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    select();
  };

  return (
    <nav aria-label="Shop by category" className="mb-8">
      <div className="scrollbar-hide -mx-4 overflow-x-auto px-4 min-[480px]:-mx-5 min-[480px]:px-5 md:mx-0 md:px-0">
        <ul className="mx-auto flex w-max gap-2 md:w-auto md:flex-wrap md:justify-center">
          {tiles.map((tile) => {
            const active = isActive(tile);
            return (
              <li key={tile.value} className="shrink-0">
                <Link
                  href={hrefFor(tile)}
                  scroll={false}
                  aria-current={active ? "true" : undefined}
                  onClick={(event) => click(event, () => onSelect(tile))}
                  className={cn(
                    "block whitespace-nowrap rounded-[2px] px-4 py-2.5 text-[11px] uppercase tracking-[0.16em] transition-colors",
                    active ? "bg-[#c9c9c9] text-charcoal" : "bg-[#ececec] text-charcoal/80 hover:bg-[#dedede]"
                  )}
                >
                  {tile.label}
                </Link>
              </li>
            );
          })}
          <li className="sticky right-0 shrink-0 md:static">
            <Link
              href={shopAllHref}
              scroll={!onShopAll}
              onClick={onShopAll && ((event) => click(event, onShopAll))}
              className="block whitespace-nowrap rounded-[2px] bg-terracotta px-4 py-2.5 text-[11px] uppercase tracking-[0.16em] text-white transition-colors hover:bg-terracotta-dark"
            >
              Shop all
            </Link>
          </li>
        </ul>
      </div>
    </nav>
  );
}
