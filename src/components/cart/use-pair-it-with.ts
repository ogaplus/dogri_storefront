"use client";

import { useEffect, useRef, useState } from "react";
import { fetchCards } from "@/lib/dogri/use-product-lines";
import type { ProductCard } from "@/types";

/** How many "Pair it with" picks the bag drawer shows at most. */
const PICKS = 4;

/**
 * Real catalogue picks to go with what is in the bag: same category first, in stock, never a piece
 * already in the bag (see /api/products/recommended). Loads while `active` (the drawer is open);
 * stays empty if the request fails, so the drawer simply hides the row.
 */
export function usePairItWith(handles: string[], active: boolean): ProductCard[] {
  const key = [...new Set(handles)].sort().join(",");
  const [items, setItems] = useState<ProductCard[]>([]);
  const loadedKey = useRef("");

  useEffect(() => {
    if (!active || !key || loadedKey.current === key) return;
    const controller = new AbortController();
    const q = encodeURIComponent(key);
    fetchCards(`/api/products/recommended?related=${q}&exclude=${q}&limit=${PICKS}`, controller.signal)
      .then((cards) => {
        loadedKey.current = key;
        setItems(cards);
      })
      .catch(() => {
        // Recommendations are optional.
      });
    return () => controller.abort();
  }, [active, key]);

  // A pick that was just added to the bag disappears at once, before the list refreshes.
  const inBag = new Set(handles);
  return items.filter((card) => !inBag.has(card.handle));
}
