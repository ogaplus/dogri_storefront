"use client";

import { AccountMenu } from "@/components/layout/AccountMenu";
import { NotificationBell } from "@/components/layout/NotificationBell";
import Link from "next/link";
import { ChevronDown, Heart, Menu, Search, ShoppingBag } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import { Logo } from "@/components/ui/Logo";
import { StoreImage } from "@/components/ui/StoreImage";
import { useHydrated } from "@/lib/use-hydrated";
import { usePagePath } from "@/lib/use-page-path";
import type { NavEntry, NavTile } from "@/lib/dogri/links";
import { useCartStore } from "@/store/cart-store";
import { useWishlistStore } from "@/store/wishlist-store";
import { useUIStore } from "@/store/ui-store";
import { AnnouncementBar, type Announcement } from "./AnnouncementBar";
import { CurrencySwitcher } from "@/components/layout/CurrencySwitcher";
import { MobileNav } from "./MobileNav";
import { Swatch } from "./NavParts";
import { cn } from "@/lib/utils";

const isSale = (label: string) => /\bsale\b/i.test(label);

const iconButton =
  "relative grid h-10 w-10 place-items-center text-charcoal transition-colors hover:text-terracotta";
/** Same, a little narrower, for the compact row where the menu needs the room. */
const compactButton =
  "relative grid h-[34px] w-9 place-items-center text-charcoal transition-colors hover:text-terracotta";
const iconProps = { className: "h-5 w-5", strokeWidth: 1.3 } as const;

/** Menus with more than nine links run in two columns. */
const columnsOf = (links: number) => (links > 9 ? 2 : 1);

/** Small square count on an icon (bag, wishlist). Hidden at zero. */
/** Count badge; after the page has settled, every change replays a small bounce. */
function Count({ value, animate = false }: { value: number; animate?: boolean }) {
  if (value <= 0) return null;
  return (
    <span
      key={animate ? value : "static"}
      className={cn(
        "absolute right-0 top-1 grid h-4 min-w-4 place-items-center bg-terracotta px-1 text-[9px] font-bold leading-none text-ivory",
        animate && "count-bump"
      )}
    >
      {value}
    </span>
  );
}

/**
 * Header in two rows, as on the reference store. Row A (logo row): search on the left, the logo
 * centred, account / wishlist / bag on the right. Row B (desktop): centred uppercase menu with
 * dropdowns and a mega menu. The header is sticky with a negative top offset, so on scroll row A
 * simply slides away while row B stays; row B then also shows a small logo and the icons, which
 * makes it a compact single row. Nothing changes height, so the page never jumps.
 */
export function Header({
  nav,
  announcements,
}: {
  nav: NavEntry[];
  announcements: Announcement[];
}) {
  const [compact, setCompact] = useState(false);
  const [activeMenu, setActiveMenu] = useState<number | null>(null);
  const cartCount = useCartStore((s) => s.items.reduce((sum, item) => sum + item.quantity, 0));
  const wishlistCount = useWishlistStore((s) => s.items.length);
  const setMobileNavOpen = useUIStore((s) => s.setMobileNavOpen);
  const setSearchOpen = useUIStore((s) => s.setSearchOpen);
  const openCartDrawer = useUIStore((s) => s.openCartDrawer);
  const reduce = useReducedMotion();
  const pathname = usePagePath();
  const uid = useId();

  const rowARef = useRef<HTMLDivElement>(null);
  const toggleRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const closeTimer = useRef<number | null>(null);
  const headerRef = useRef<HTMLElement>(null);
  const focusPanel = useRef(false);

  // Row A has left the screen (only on desktop, where the header sticks below it).
  useEffect(() => {
    const update = () => {
      const row = rowARef.current;
      if (!row) return;
      setCompact(row.getBoundingClientRect().bottom <= 4);
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  useEffect(
    () => () => {
      if (closeTimer.current) window.clearTimeout(closeTimer.current);
    },
    []
  );

  // ArrowDown on a menu button opens it and moves focus to its first link.
  useEffect(() => {
    if (activeMenu === null || !focusPanel.current) return;
    focusPanel.current = false;
    document.querySelector<HTMLElement>(`[data-menu-panel="${uid}-${activeMenu}"] a`)?.focus();
  }, [activeMenu, uid]);

  // Counts come from browser storage: show them only after hydration to avoid a mismatch.
  const mounted = useHydrated();
  // Count badges bounce on changes only once the page has settled (not when the stored bag loads).
  const [countsLive, setCountsLive] = useState(false);
  useEffect(() => {
    const id = window.setTimeout(() => setCountsLive(true), 1200);
    return () => window.clearTimeout(id);
  }, []);
  // Opening animation: on a full page load of the homepage the header drops in after the intro
  // curtain (the .intro-header rules in globals.css). Decided once, so it never replays on a
  // client-side navigation.
  const [introOnLoad] = useState(() => pathname === "/" && !mounted);
  const bagCount = mounted ? cartCount : 0;
  const savedCount = mounted ? wishlistCount : 0;

  const clearClose = () => {
    if (closeTimer.current) window.clearTimeout(closeTimer.current);
    closeTimer.current = null;
  };
  const openMenu = (i: number | null) => {
    clearClose();
    setActiveMenu(i);
  };
  const scheduleClose = () => {
    clearClose();
    closeTimer.current = window.setTimeout(() => setActiveMenu(null), 140);
  };

  // An open menu closes when the page scrolls, when the pointer is outside the header, or on a
  // click elsewhere. Browsers skip mouseleave while the page scrolls under a still pointer (and
  // the header changes height as it compacts), so hover alone could leave a big menu stuck open.
  useEffect(() => {
    if (activeMenu === null) return;
    const header = headerRef.current;
    const startY = window.scrollY;
    const onScroll = () => {
      if (Math.abs(window.scrollY - startY) > 24) setActiveMenu(null);
    };
    const outside = (e: PointerEvent) => {
      const node = e.target as Node | null;
      return !header || !node || !header.contains(node);
    };
    const onPointerMove = (e: PointerEvent) => {
      // Same short delay as mouseleave; not restarted on every move, so it always runs out.
      if (e.pointerType !== "mouse") return;
      if (!outside(e)) {
        // Back over the header or its menu: keep it open.
        if (closeTimer.current !== null) window.clearTimeout(closeTimer.current);
        closeTimer.current = null;
      } else if (closeTimer.current === null) {
        closeTimer.current = window.setTimeout(() => setActiveMenu(null), 140);
      }
    };
    const onPointerDown = (e: PointerEvent) => {
      if (outside(e)) setActiveMenu(null);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("pointermove", onPointerMove, { passive: true });
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [activeMenu]);

  const wishlistLabel = `Wishlist${savedCount ? ` (${savedCount})` : ""}`;
  const bagLabel = `Open shopping bag${bagCount ? ` (${bagCount} items)` : ""}`;

  const bagButton = (target: boolean, className = iconButton) => (
    <button
      type="button"
      onClick={() => openCartDrawer()}
      // The fly-to-bag animation lands on whichever bag is showing.
      data-bag-target={target ? "" : undefined}
      aria-label={bagLabel}
      className={className}
    >
      <ShoppingBag {...iconProps} />
      <Count value={bagCount} animate={countsLive} />
    </button>
  );

  const navLabel =
    "label-caps relative inline-flex h-[34px] items-center whitespace-nowrap text-[12px] tracking-[0.12em] text-charcoal xl:tracking-[0.18em] transition-colors hover:text-terracotta " +
    "after:absolute after:inset-x-0 after:bottom-1.5 after:h-px after:origin-center after:scale-x-0 after:bg-terracotta after:transition-transform after:duration-300 hover:after:scale-x-100";

  // Collection photo with its name, beside the links of a menu (desktop only).
  const tileCard = (tile: NavTile, className?: string) => (
    <Link
      href={tile.href}
      onClick={() => setActiveMenu(null)}
      className={cn("group/feature block", className)}
    >
      <div className="relative aspect-[4/5] img-skeleton overflow-hidden bg-sand">
        <StoreImage
          src={tile.imageUrl}
          alt=""
          loading="eager"
          fill
          sizes="180px"
          className="img-fashion transition-transform duration-700 ease-out group-hover/feature:scale-[1.04]"
        />
      </div>
      <p className="label-caps mt-3 text-[11px] leading-snug text-charcoal underline-offset-4 transition-colors group-hover/feature:text-terracotta group-hover/feature:underline">
        {tile.title}
      </p>
    </Link>
  );

  const menuLinks = (links: NavEntry["columns"][number]["links"], nowrap: boolean) => (
    <ul className={cn("gap-x-10", columnsOf(links.length) === 2 && "columns-2")}>
      {links.map((item, j) => (
        <li key={`${item.label}-${j}`} className="break-inside-avoid py-[5px]">
          {item.href ? (
            <Link
              href={item.href}
              onClick={() => setActiveMenu(null)}
              className={cn(
                "text-[12.5px] uppercase tracking-[0.08em] text-charcoal/80 transition-colors hover:text-terracotta",
                nowrap && "whitespace-nowrap"
              )}
            >
              {item.swatch && <Swatch colour={item.swatch} />}
              {item.label}
            </Link>
          ) : (
            <span className="text-[12.5px] uppercase tracking-[0.08em] text-charcoal/80">{item.label}</span>
          )}
        </li>
      ))}
    </ul>
  );

  return (
    <>
      <AnnouncementBar items={announcements} />
      <header
        ref={headerRef}
        className={cn("sticky top-0 z-50 border-b border-border bg-ivory lg:-top-16", introOnLoad && "intro-header")}
        onMouseLeave={scheduleClose}
        onBlur={(e) => {
          const next = e.relatedTarget as Node | null;
          if (next && !e.currentTarget.contains(next)) setActiveMenu(null);
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape" && activeMenu !== null) {
            const toggle = toggleRefs.current[activeMenu];
            setActiveMenu(null);
            toggle?.focus();
          }
        }}
      >
        {/* Row A: search · logo · icons (the whole header on mobile) */}
        <div
          ref={rowARef}
          className="container-premium grid h-14 grid-cols-[1fr_auto_1fr] items-center lg:h-16"
        >
          <div className="-ml-2 flex items-center lg:ml-0">
            <button
              type="button"
              aria-label="Open menu"
              className={cn(iconButton, "lg:hidden")}
              onClick={() => setMobileNavOpen(true)}
            >
              <Menu {...iconProps} />
            </button>
            <button
              type="button"
              aria-label="Search"
              onClick={() => setSearchOpen(true)}
              className={cn(iconButton, "lg:hidden")}
            >
              <Search {...iconProps} />
            </button>
            <button
              type="button"
              aria-label="Search"
              onClick={() => setSearchOpen(true)}
              className="hidden w-56 items-center gap-3 border-b border-charcoal/25 pb-1.5 pt-2 text-left text-charcoal transition-colors hover:border-charcoal hover:text-terracotta lg:flex xl:w-64"
            >
              <Search className="h-4 w-4" strokeWidth={1.3} aria-hidden />
              <span className="label-caps text-[11px] tracking-[0.2em] text-muted">Search</span>
            </button>
          </div>

          <Link href="/" aria-label="DOGRI home" className="block">
            <Logo priority className="h-9 lg:h-12" />
          </Link>

          <div className="-mr-2 flex items-center justify-end lg:mr-0">
            <CurrencySwitcher className="mr-1 hidden md:block" />
            <NotificationBell className={iconButton} iconProps={iconProps} />
            <div className="hidden md:block">
              <AccountMenu className={iconButton} iconProps={iconProps} />
            </div>
            <Link href="/wishlist" aria-label={wishlistLabel} className={iconButton}>
              <Heart {...iconProps} />
              <Count value={savedCount} animate={countsLive} />
            </Link>
            {bagButton(!compact)}
          </div>
        </div>

        {/* Row B: centred menu (desktop). Becomes the single compact row once row A has scrolled away. */}
        <div className="hidden border-t border-border lg:block">
          <div className="container-premium grid grid-cols-[1fr_auto_1fr] items-center">
            <div
              className={cn(
                "transition-[opacity,visibility] duration-200",
                compact ? "visible opacity-100" : "invisible opacity-0"
              )}
            >
              <Link href="/" aria-label="DOGRI home" className="hidden w-fit xl:block">
                <Logo className="h-7" />
              </Link>
            </div>

            <nav aria-label="Main" className="flex flex-wrap items-center justify-center gap-x-4 xl:gap-x-8 2xl:gap-x-9">
              {nav.map((entry, i) => {
                const hasMenu = entry.columns.length > 0;
                const tiles = entry.tiles ?? [];
                // Several photo tiles need the room of a mega menu even when there is one column.
                const isMega = entry.columns.length > 1 || tiles.length > 1;
                const open = hasMenu && activeMenu === i;
                const panelId = `${uid}-${i}`;
                const current = !!entry.href && entry.href !== "/" && pathname.startsWith(entry.href);
                const labelClass = cn(
                  navLabel,
                  isSale(entry.label) && "text-terracotta",
                  (open || current) && "text-terracotta after:scale-x-100"
                );
                const chevron = (
                  <ChevronDown
                    className={cn("h-3 w-3 transition-transform duration-300", open && "rotate-180")}
                    strokeWidth={1.5}
                    aria-hidden
                  />
                );
                const onToggleKey = (e: React.KeyboardEvent) => {
                  if (e.key === "ArrowDown") {
                    e.preventDefault();
                    focusPanel.current = true;
                    openMenu(i);
                  }
                };
                const toggleRef = (el: HTMLButtonElement | null) => {
                  toggleRefs.current[i] = el;
                };

                return (
                  <div
                    key={`${entry.label}-${i}`}
                    // A mega menu spans the whole header, so only a dropdown anchors to its item.
                    className={cn("flex items-center", !isMega && "relative")}
                    onMouseEnter={() => openMenu(hasMenu ? i : null)}
                  >
                    {entry.href ? (
                      <Link
                        href={entry.href}
                        className={labelClass}
                        aria-current={current ? "page" : undefined}
                        onClick={() => setActiveMenu(null)}
                      >
                        {entry.label}
                      </Link>
                    ) : (
                      <button
                        type="button"
                        ref={toggleRef}
                        className={cn(labelClass, "gap-1.5")}
                        aria-expanded={hasMenu ? open : undefined}
                        aria-controls={hasMenu ? panelId : undefined}
                        onClick={() => hasMenu && openMenu(open ? null : i)}
                        onKeyDown={hasMenu ? onToggleKey : undefined}
                      >
                        {entry.label}
                        {hasMenu && chevron}
                      </button>
                    )}
                    {entry.href && hasMenu && (
                      <button
                        type="button"
                        ref={toggleRef}
                        aria-label={`${open ? "Close" : "Open"} ${entry.label} menu`}
                        aria-expanded={open}
                        aria-controls={panelId}
                        className="grid h-[34px] w-5 place-items-center text-charcoal transition-colors hover:text-terracotta"
                        onClick={() => openMenu(open ? null : i)}
                        onKeyDown={onToggleKey}
                      >
                        {chevron}
                      </button>
                    )}

                    <AnimatePresence>
                      {open && (
                        <motion.div
                          id={panelId}
                          data-menu-panel={panelId}
                          className={cn(
                            "absolute top-full z-10 bg-ivory shadow-[0_26px_34px_-28px] shadow-wine/25",
                            isMega
                              ? "inset-x-0 border-b border-border"
                              : "left-1/2 w-max min-w-[220px] max-w-[min(90vw,520px)] -translate-x-1/2 border border-t-0 border-border"
                          )}
                          initial={reduce ? false : { opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: 4 }}
                          transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                        >
                          {isMega ? (
                            <div className="container-premium max-h-[calc(100vh-9rem)] overflow-y-auto py-9">
                              <div className={cn(tiles.length > 0 && "flex justify-center gap-x-16")}>
                                <div
                                  className="grid gap-x-10 gap-y-8"
                                  style={{
                                    gridTemplateColumns: entry.columns
                                      .map((c) =>
                                        tiles.length
                                          ? `minmax(0, ${columnsOf(c.links.length) * 200}px)`
                                          : `minmax(0, ${columnsOf(c.links.length)}fr)`
                                      )
                                      .join(" "),
                                  }}
                                >
                                  {entry.columns.map((column, ci) => (
                                    <div key={`${column.title ?? entry.label}-${ci}`}>
                                      {column.title && (
                                        <p className="label-caps mb-4 border-b border-border pb-3 text-[11px] font-bold tracking-[0.2em] text-terracotta">
                                          {column.title}
                                        </p>
                                      )}
                                      {menuLinks(column.links, false)}
                                    </div>
                                  ))}
                                </div>
                                {tiles.length > 0 && (
                                  <ul className="flex shrink-0 gap-5">
                                    {tiles.map((tile) => (
                                      <li key={tile.href}>{tileCard(tile, "w-[150px]")}</li>
                                    ))}
                                  </ul>
                                )}
                              </div>
                            </div>
                          ) : (
                            <div className="flex max-h-[calc(100vh-9rem)] gap-8 overflow-y-auto px-7 py-6">
                              <div className="min-w-0">
                              {entry.columns.map((column, ci) => (
                                <div key={`${column.title ?? entry.label}-${ci}`}>
                                  {column.title && (
                                    <p className="label-caps mb-3 text-[11px] font-bold tracking-[0.2em] text-terracotta">
                                      {column.title}
                                    </p>
                                  )}
                                  {menuLinks(column.links, true)}
                                </div>
                              ))}
                              </div>
                              {tiles.length === 1 && tileCard(tiles[0], "w-[180px] shrink-0")}
                            </div>
                          )}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
            </nav>

            <div
              className={cn(
                "flex items-center justify-end transition-[opacity,visibility] duration-200",
                compact ? "visible opacity-100" : "invisible opacity-0"
              )}
            >
              <CurrencySwitcher className="ml-3 hidden border-l border-charcoal/15 pl-4 xl:block [&>button]:h-[34px]" />
              <button type="button" aria-label="Search" onClick={() => setSearchOpen(true)} className={compactButton}>
                <Search {...iconProps} />
              </button>
              <NotificationBell className={compactButton} iconProps={iconProps} />
              <div className="hidden xl:block">
                <AccountMenu className={compactButton} iconProps={iconProps} />
              </div>
              <Link href="/wishlist" aria-label={wishlistLabel} className={cn(compactButton, "hidden xl:grid")}>
                <Heart {...iconProps} />
                <Count value={savedCount} animate={countsLive} />
              </Link>
              {bagButton(compact, compactButton)}
            </div>
          </div>
        </div>
      </header>
      <MobileNav nav={nav} bagCount={bagCount} savedCount={savedCount} />
    </>
  );
}
