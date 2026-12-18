"use client";

import Link from "next/link";
import { Heart, Home, LayoutGrid, Search, ShoppingBag } from "lucide-react";
import { useEffect, useState } from "react";
import { hidesBottomNav } from "@/lib/bottom-nav";
import { useHydrated } from "@/lib/use-hydrated";
import { usePagePath } from "@/lib/use-page-path";
import { cn } from "@/lib/utils";
import { useCartStore } from "@/store/cart-store";
import { useUIStore } from "@/store/ui-store";
import { useWishlistStore } from "@/store/wishlist-store";

function Badge({ value, live }: { value: number; live: boolean }) {
  if (value <= 0) return null;
  return (
    <span
      key={live ? value : "static"}
      className={cn(
        "absolute -right-2 -top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-terracotta px-1 text-[9px] font-bold leading-none text-ivory",
        live && "count-bump"
      )}
    >
      {value}
    </span>
  );
}

/**
 * Phones only: a fixed bottom menu (Home, Shop, Search, Wishlist, Bag) on a frosted ivory bar,
 * the current page marked in brand red. Hidden on pages with their own bottom bar. A spacer of
 * the same height keeps the footer clear of it.
 */
export function BottomNav() {
  const pathname = usePagePath();
  const mounted = useHydrated();
  const cartCount = useCartStore((s) => s.items.reduce((sum, item) => sum + item.quantity, 0));
  const savedCount = useWishlistStore((s) => s.items.length);
  const openCartDrawer = useUIStore((s) => s.openCartDrawer);
  const setSearchOpen = useUIStore((s) => s.setSearchOpen);
  const setMobileNavOpen = useUIStore((s) => s.setMobileNavOpen);
  const [live, setLive] = useState(false);
  useEffect(() => {
    const id = window.setTimeout(() => setLive(true), 1200);
    return () => window.clearTimeout(id);
  }, []);

  if (hidesBottomNav(pathname)) return null;

  const item = (on: boolean) =>
    cn(
      "relative flex flex-1 flex-col items-center justify-center gap-1 text-[9.5px] uppercase tracking-[0.12em] transition-colors",
      on ? "text-terracotta" : "text-charcoal/70 active:text-terracotta"
    );
  const icon = "h-[21px] w-[21px]";
  const dot = (on: boolean) =>
    on && <span aria-hidden className="absolute top-1 h-1 w-1 rounded-full bg-terracotta" />;

  return (
    <>
      <div aria-hidden className="h-[calc(3.75rem+env(safe-area-inset-bottom))] md:hidden" />
      <nav
        aria-label="Quick menu"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-border/80 bg-ivory/90 pb-[env(safe-area-inset-bottom)] shadow-[0_-10px_30px_-20px_rgba(46,36,34,0.45)] backdrop-blur-md md:hidden"
      >
        <div className="flex h-[3.75rem] items-stretch">
          <Link href="/" className={item(pathname === "/")} aria-current={pathname === "/" ? "page" : undefined}>
            {dot(pathname === "/")}
            <Home className={icon} strokeWidth={1.4} aria-hidden />
            Home
          </Link>
          <button type="button" className={item(pathname.startsWith("/collections"))} onClick={() => setMobileNavOpen(true)}>
            {dot(pathname.startsWith("/collections"))}
            <LayoutGrid className={icon} strokeWidth={1.4} aria-hidden />
            Shop
          </button>
          <button type="button" className={item(pathname.startsWith("/search"))} onClick={() => setSearchOpen(true)}>
            {dot(pathname.startsWith("/search"))}
            <Search className={icon} strokeWidth={1.4} aria-hidden />
            Search
          </button>
          <Link
            href="/wishlist"
            className={item(pathname === "/wishlist")}
            aria-current={pathname === "/wishlist" ? "page" : undefined}
            aria-label={`Wishlist${mounted && savedCount ? ` (${savedCount})` : ""}`}
          >
            {dot(pathname === "/wishlist")}
            <span className="relative">
              <Heart className={icon} strokeWidth={1.4} aria-hidden />
              <Badge value={mounted ? savedCount : 0} live={live} />
            </span>
            Wishlist
          </Link>
          <button
            type="button"
            className={item(pathname === "/cart")}
            onClick={() => openCartDrawer()}
            aria-label={`Open shopping bag${mounted && cartCount ? ` (${cartCount} items)` : ""}`}
          >
            {dot(pathname === "/cart")}
            <span className="relative">
              <ShoppingBag className={icon} strokeWidth={1.4} aria-hidden />
              <Badge value={mounted ? cartCount : 0} live={live} />
            </span>
            Bag
          </button>
        </div>
      </nav>
    </>
  );
}
