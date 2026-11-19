"use client";

import { Check, ChevronDown, Search } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { CURRENCIES, flagUrl } from "@/lib/currency";
import { useHydrated } from "@/lib/use-hydrated";
import { cn } from "@/lib/utils";
import { useCurrencyStore } from "@/store/currency-store";

function Flag({ country, className }: { country: string; className?: string }) {
  return (
    // Tiny static flag from a public CDN; next/image would add nothing for a 20px icon.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={flagUrl(country)}
      alt=""
      width={40}
      height={30}
      loading="lazy"
      className={cn("shrink-0 object-cover shadow-[0_0_0_1px_rgba(46,36,34,0.12)]", className)}
    />
  );
}

/**
 * Display-currency picker: flag + code in the header; opens a searchable list of currencies with
 * flags. Prices across the site convert at the day's rate; checkout still charges INR.
 * `variant="menu"` is the full-width version for the mobile menu; `variant="footer"` is a bordered
 * button whose list opens upwards.
 */
export function CurrencySwitcher({
  variant = "header",
  className,
}: {
  variant?: "header" | "menu" | "footer";
  className?: string;
}) {
  const hydrated = useHydrated();
  const stored = useCurrencyStore((s) => s.currency);
  const setCurrency = useCurrencyStore((s) => s.setCurrency);
  const code = hydrated ? stored : "INR";
  const current = CURRENCIES.find((c) => c.code === code) ?? CURRENCIES[0];
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const rootRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const listId = useId();

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? CURRENCIES.filter((c) => `${c.name} ${c.code}`.toLowerCase().includes(q)) : CURRENCIES;
  }, [query]);

  useEffect(() => {
    if (!open) return;
    searchRef.current?.focus({ preventScroll: true });
    const onDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);

  const choose = (next: string) => {
    setCurrency(next);
    setOpen(false);
    setQuery("");
  };

  const menu = variant === "menu";
  const footer = variant === "footer";

  return (
    <div
      ref={rootRef}
      className={cn("relative", className)}
      onKeyDown={(e) => {
        if (e.key === "Escape" && open) {
          e.stopPropagation();
          setOpen(false);
          rootRef.current?.querySelector<HTMLButtonElement>("[data-currency-toggle]")?.focus();
        }
      }}
    >
      <button
        type="button"
        data-currency-toggle
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-label={`Currency: ${current.name} (${current.code}). Change currency`}
        onClick={() => setOpen((v) => !v)}
        className={cn(
          "flex items-center gap-2 text-charcoal transition-colors hover:text-terracotta",
          menu
            ? "w-full justify-between border border-border bg-white px-4 py-3"
            : footer
              ? "h-11 min-w-[9.5rem] justify-between gap-4 border border-charcoal/25 bg-white px-4 hover:border-terracotta"
              : "h-10 px-2"
        )}
      >
        <span className="flex items-center gap-2">
          <Flag country={current.country} className="h-[13px] w-[18px]" />
          <span className="text-[11px] tracking-[0.18em]">{current.code}</span>
        </span>
        <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", open && "rotate-180")} strokeWidth={1.5} aria-hidden />
      </button>

      {open && (
        <div
          className={cn(
            "animate-fade-in z-[70] flex max-h-[min(460px,70vh)] flex-col border border-border bg-white shadow-[0_24px_60px_-20px_rgba(46,36,34,0.35)]",
            menu
              ? "absolute inset-x-0 bottom-full mb-2"
              : footer
                ? "absolute bottom-full left-0 mb-2 w-[min(340px,calc(100vw-3rem))]"
                : "absolute right-0 top-full mt-2 w-[min(340px,calc(100vw-2rem))]"
          )}
        >
          <label className="flex items-center gap-2.5 border-b border-border px-4 py-3">
            <Search className="h-4 w-4 shrink-0 text-muted" strokeWidth={1.4} aria-hidden />
            <span className="sr-only">Search currencies</span>
            <input
              ref={searchRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search currency"
              className="w-full bg-transparent text-[13px] outline-none placeholder:text-muted"
              onKeyDown={(e) => {
                if (e.key === "Enter" && list[0]) {
                  e.preventDefault();
                  choose(list[0].code);
                }
              }}
            />
          </label>
          <ul id={listId} role="listbox" aria-label="Currency" className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
            {list.map((c) => {
              const on = c.code === code;
              return (
                <li key={c.code} role="presentation" className="border-b border-border/70 last:border-b-0">
                  <button
                    type="button"
                    role="option"
                    aria-selected={on}
                    onClick={() => choose(c.code)}
                    className={cn(
                      "flex w-full items-center gap-4 px-4 py-3 text-left transition-colors hover:bg-sand/60",
                      on && "bg-sand/40"
                    )}
                  >
                    <Flag country={c.country} className="h-[21px] w-7" />
                    <span className="min-w-0 flex-1 truncate text-[12px] uppercase tracking-[0.16em] text-charcoal">
                      {c.name} ({c.code})
                    </span>
                    {on && <Check className="h-4 w-4 shrink-0 text-terracotta" strokeWidth={1.8} aria-hidden />}
                  </button>
                </li>
              );
            })}
            {list.length === 0 && <li className="px-4 py-6 text-center text-[12px] text-muted">No currency found</li>}
          </ul>
          <p className="border-t border-border bg-ivory px-4 py-2.5 text-[11px] leading-snug text-muted">
            Prices are converted at today&apos;s rate for reference. Orders are charged in INR (₹).
          </p>
        </div>
      )}
    </div>
  );
}
