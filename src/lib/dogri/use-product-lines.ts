"use client";

import { useEffect, useState } from "react";
import type { ProductCard, ProductLine } from "@/types";

const EMPTY: ProductLine[] = [];

interface LinesState {
  /** Handles key the lines belong to. */
  key: string;
  lines: ProductLine[];
  /** Handles key whose last request failed. */
  failedKey: string;
}

/** Load cards with sizes for some handles through the website's own API. */
export function useProductLines(handles: string[]) {
  const key = [...new Set(handles)].sort().join(",");
  const [state, setState] = useState<LinesState>({ key: "", lines: EMPTY, failedKey: "" });

  useEffect(() => {
    if (!key) return;
    const controller = new AbortController();
    fetch(`/api/products/lines?handles=${encodeURIComponent(key)}`, {
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
      .then((body: { items: ProductLine[] }) =>
        setState({ key, lines: body.items, failedKey: "" })
      )
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        console.error("product lines", error);
        setState((s) => ({ ...s, failedKey: key }));
      });
    return () => controller.abort();
  }, [key]);

  const ready = Boolean(key) && state.key === key;
  const failed = Boolean(key) && !ready && state.failedKey === key;
  return {
    /** Stable between renders once loaded (safe as an effect dependency). */
    lines: ready ? state.lines : EMPTY,
    /** True once the lines for exactly these handles have arrived. */
    ready,
    loading: Boolean(key) && !ready && !failed,
    failed,
  };
}

/** Load a short list of cards (recommendations, search suggestions). */
export async function fetchCards(url: string, signal?: AbortSignal): Promise<ProductCard[]> {
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`${url} → ${res.status}`);
  const body = (await res.json()) as { items: ProductCard[] };
  return body.items;
}
