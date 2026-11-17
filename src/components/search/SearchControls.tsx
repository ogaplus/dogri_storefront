"use client";

import { Search, X } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { eyebrow, fieldInput } from "@/components/commerce/ui";
import { SORT_OPTIONS, type ListingSort } from "@/lib/dogri/listing";
import { cn } from "@/lib/utils";

export function SearchControls({
  query,
  sort,
  showSort,
}: {
  query: string;
  sort: ListingSort;
  showSort: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [value, setValue] = useState(query);
  const [pending, startTransition] = useTransition();

  const go = (q: string, nextSort: ListingSort) => {
    const params = new URLSearchParams();
    if (q.trim()) params.set("q", q.trim());
    if (nextSort !== "default") params.set("sort", nextSort);
    const qs = params.toString();
    startTransition(() => router.push(qs ? `${pathname}?${qs}` : pathname));
  };

  return (
    <div className="mb-8 flex flex-wrap items-center justify-between gap-3 border-b border-border pb-5">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          go(value, sort);
        }}
        className="w-full max-w-xl"
        role="search"
      >
        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-charcoal/60" strokeWidth={1.5} />
          <input
            type="search"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="Search by name, fabric or colour…"
            className={cn(fieldInput, "pl-10 pr-10")}
            aria-label="Search"
          />
          {value && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => {
                setValue("");
                go("", "default");
              }}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1 hover:text-terracotta"
            >
              <X className="h-4 w-4" strokeWidth={1.5} />
            </button>
          )}
        </div>
      </form>
      {showSort && (
        <label className="flex items-center gap-3">
          <span className={eyebrow}>Sort</span>
          <select
            value={sort}
            disabled={pending}
            onChange={(e) => go(query, e.target.value as ListingSort)}
            className="border border-border bg-white px-3 py-2 text-[12px] tracking-[0.04em] outline-none transition-colors focus:border-terracotta"
          >
            {SORT_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>
      )}
    </div>
  );
}
