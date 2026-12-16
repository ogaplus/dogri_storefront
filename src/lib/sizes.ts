"use client";

import { useEffect, useState } from "react";

/**
 * A product option code is a Store size ("M", "XS", "3XL") or a size + set combination
 * ("M/no-dupatta" = M without dupatta). Each has its own price and stock in the Store API, so the
 * bag, checkout and orders treat it like any other size. Names come from Settings → Sizes & sets.
 */
export interface SizeOptionsData {
  sizes: { code: string; label: string }[];
  sets: { code: string; label: string; pieces: string[] }[];
  /** Size chart unit picked in Settings → Sizes & sets ("in" when not set). */
  chartUnit?: "in" | "cm";
  /** Measurement chart edited in Studio; null/missing = DEFAULT_SIZE_CHART. */
  sizeChart?: import("@/lib/set-options").SizeChart | null;
  /** Display-currency markup % by code, from Settings → Currency (missing = none). */
  currencyMarkups?: Record<string, number>;
}

export function splitSize(code: string): { size: string; set: string } {
  const [size, set = ""] = code.split("/");
  return { size, set };
}

function humanize(set: string): string {
  const words = set.replace(/-/g, " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export function setName(set: string, data: SizeOptionsData | null): string {
  if (!set) return "Complete set";
  return data?.sets.find((s) => s.code === set)?.label ?? humanize(set);
}

/** "M/no-dupatta" → "M · Without dupatta"; "M" → "M". */
export function sizeLabel(code: string, data: SizeOptionsData | null = null): string {
  const { size, set } = splitSize(code);
  return set ? `${size} · ${setName(set, data)}` : size;
}

let cache: SizeOptionsData | null = null;
let loading: Promise<SizeOptionsData | null> | null = null;

/** Size and set names, loaded once per page view. */
export function useSizeOptions(initial: SizeOptionsData | null = null): SizeOptionsData | null {
  const [data, setData] = useState<SizeOptionsData | null>(initial ?? cache);
  useEffect(() => {
    if (initial) {
      cache = initial;
      return;
    }
    if (cache) return;
    loading ??= fetch("/api/size-options")
      .then((r) => (r.ok ? (r.json() as Promise<SizeOptionsData>) : null))
      .catch(() => null)
      .then((d) => (cache = d));
    let alive = true;
    void loading.then((d) => alive && setData(d));
    return () => {
      alive = false;
    };
  }, [initial]);
  return data;
}
