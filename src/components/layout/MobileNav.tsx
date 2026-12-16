"use client";

import Link from "next/link";
import { Heart, Minus, Plus, Search, ShoppingBag, User, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import { Logo } from "@/components/ui/Logo";
import { StoreImage } from "@/components/ui/StoreImage";
import { BRAND } from "@/lib/constants";
import type { NavEntry } from "@/lib/dogri/links";
import { useUIStore } from "@/store/ui-store";
import { cn } from "@/lib/utils";
import { CurrencySwitcher } from "./CurrencySwitcher";
import { Swatch } from "./NavParts";

export function MobileNav({
  nav,
  bagCount,
  savedCount,
}: {
  nav: NavEntry[];
  bagCount: number;
  savedCount: number;
}) {
  const open = useUIStore((s) => s.mobileNavOpen);
  const setOpen = useUIStore((s) => s.setMobileNavOpen);
  const setSearchOpen = useUIStore((s) => s.setSearchOpen);
  // With a single section ("Shop by") a closed accordion leaves the menu looking empty: open it.
  const [expanded, setExpanded] = useState<number | null>(() => (nav.length === 1 ? 0 : null));
  const reduce = useReducedMotion();
  const closeRef = useRef<HTMLButtonElement>(null);

  // Lock page scroll, close on Esc, move focus in and put it back on close.
  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    closeRef.current?.focus();
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
      previous?.focus?.();
    };
  }, [open, setOpen]);

  const close = () => setOpen(false);
  const tel = `tel:${BRAND.phone.replace(/\s+/g, "")}`;
  const utility =
    "flex items-center gap-2.5 py-3.5 text-[11px] uppercase tracking-[0.16em] transition-colors hover:text-terracotta";

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[60] lg:hidden">
          <motion.button
            type="button"
            aria-label="Close menu overlay"
            tabIndex={-1}
            className="absolute inset-0 bg-charcoal/45"
            onClick={close}
            initial={reduce ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
          />
          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label="Menu"
            className="absolute left-0 top-0 flex h-full w-[min(100%,380px)] flex-col bg-ivory"
            initial={reduce ? false : { x: "-100%" }}
            animate={{ x: 0 }}
            exit={{ x: "-100%" }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="flex h-14 shrink-0 items-center justify-between border-b border-border pl-5 pr-3">
              <Link href="/" onClick={close} aria-label="DOGRI home">
                <Logo className="h-8" />
              </Link>
              <button
                ref={closeRef}
                type="button"
                aria-label="Close menu"
                onClick={close}
                className="grid h-10 w-10 place-items-center transition-colors hover:text-terracotta"
              >
                <X className="h-5 w-5" strokeWidth={1.3} />
              </button>
            </div>

            <nav aria-label="Mobile" className="flex-1 overflow-y-auto px-5 py-2">
              {nav.map((entry, i) => {
                const hasMenu = entry.columns.length > 0;
                const isOpen = expanded === i;
                const panelId = `mobile-nav-panel-${i}`;
                const label =
                  "flex-1 py-4 text-left text-[13px] uppercase tracking-[0.18em] transition-colors hover:text-terracotta";
                const sale = /\bsale\b/i.test(entry.label) && "text-terracotta";
                return (
                  <div key={`${entry.label}-${i}`} className="border-b border-border">
                    <div className="flex items-center">
                      {entry.href ? (
                        <Link href={entry.href} onClick={close} className={cn(label, sale)}>
                          {entry.label}
                        </Link>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setExpanded(isOpen ? null : i)}
                          aria-expanded={hasMenu ? isOpen : undefined}
                          aria-controls={hasMenu ? panelId : undefined}
                          className={cn(label, sale)}
                        >
                          {entry.label}
                        </button>
                      )}
                      {hasMenu && (
                        <button
                          type="button"
                          aria-label={`${isOpen ? "Collapse" : "Expand"} ${entry.label}`}
                          aria-expanded={isOpen}
                          aria-controls={panelId}
                          className="grid h-12 w-10 place-items-center transition-colors hover:text-terracotta"
                          onClick={() => setExpanded(isOpen ? null : i)}
                        >
                          {isOpen ? (
                            <Minus className="h-4 w-4" strokeWidth={1.3} aria-hidden />
                          ) : (
                            <Plus className="h-4 w-4" strokeWidth={1.3} aria-hidden />
                          )}
                        </button>
                      )}
                    </div>
                    <AnimatePresence initial={false}>
                      {hasMenu && isOpen && (
                        <motion.div
                          id={panelId}
                          initial={reduce ? false : { height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.28 }}
                          className="overflow-hidden"
                        >
                          <div className="space-y-5 pb-5 pl-1">
                            {entry.columns.map((column, ci) => (
                              <div key={`${column.title ?? entry.label}-${ci}`}>
                                {column.title && (
                                  <p className="label-caps mb-2.5 text-[10.5px] font-bold tracking-[0.2em] text-terracotta">
                                    {column.title}
                                  </p>
                                )}
                                <ul className="space-y-2.5">
                                  {column.links.map((item, j) => (
                                    <li key={`${item.label}-${j}`}>
                                      {item.href ? (
                                        <Link
                                          href={item.href}
                                          onClick={close}
                                          className="text-[13px] uppercase tracking-[0.08em] text-charcoal/85 transition-colors hover:text-terracotta"
                                        >
                                          {item.swatch && <Swatch colour={item.swatch} />}
                                          {item.label}
                                        </Link>
                                      ) : (
                                        <span className="text-[13px] uppercase tracking-[0.08em] text-charcoal/85">{item.label}</span>
                                      )}
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            ))}
                            {entry.tiles && entry.tiles.length > 0 && (
                              <ul className="scrollbar-hide -mr-5 flex gap-3 overflow-x-auto pr-5">
                                {entry.tiles.map((tile) => (
                                  <li key={tile.href} className="w-[104px] shrink-0">
                                    <Link href={tile.href} onClick={close} className="group block">
                                      <span className="relative block aspect-[4/5] img-skeleton overflow-hidden bg-sand">
                                        <StoreImage
                                          src={tile.imageUrl}
                                          alt=""
                                          loading="eager"
                                          fill
                                          sizes="104px"
                                          className="img-fashion"
                                        />
                                      </span>
                                      <span className="label-caps mt-2 block text-[10px] leading-snug tracking-[0.14em] group-hover:text-terracotta">
                                        {tile.title}
                                      </span>
                                    </Link>
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
            </nav>

            <div className="shrink-0 border-t border-border bg-sand px-5 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-1">
              <CurrencySwitcher variant="menu" className="mb-1 mt-3" />
              <ul className="grid grid-cols-2 border-b border-border">
                <li className="border-b border-r border-border">
                  <button
                    type="button"
                    className={cn(utility, "w-full")}
                    onClick={() => {
                      close();
                      setSearchOpen(true);
                    }}
                  >
                    <Search className="h-4 w-4" strokeWidth={1.3} aria-hidden /> Search
                  </button>
                </li>
                <li className="border-b border-border pl-4">
                  <Link href="/account" onClick={close} className={utility}>
                    <User className="h-4 w-4" strokeWidth={1.3} aria-hidden /> Account
                  </Link>
                </li>
                <li className="border-r border-border">
                  <Link href="/wishlist" onClick={close} className={utility}>
                    <Heart className="h-4 w-4" strokeWidth={1.3} aria-hidden /> Wishlist ({savedCount})
                  </Link>
                </li>
                <li className="pl-4">
                  <Link href="/cart" onClick={close} className={utility}>
                    <ShoppingBag className="h-4 w-4" strokeWidth={1.3} aria-hidden /> Bag ({bagCount})
                  </Link>
                </li>
              </ul>
              <p className="pt-3 text-[11px] tracking-[0.06em] text-muted">
                <a href={tel} className="whitespace-nowrap hover:text-terracotta">
                  {BRAND.phone}
                </a>
                <span aria-hidden className="mx-2">
                  ·
                </span>
                <a href={`mailto:${BRAND.email}`} className="break-all hover:text-terracotta">
                  {BRAND.email}
                </a>
              </p>
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
