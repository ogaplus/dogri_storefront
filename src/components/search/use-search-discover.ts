"use client";

import { useEffect, useState } from "react";
import type { PublicImage } from "@/types";

export interface DiscoverCategory {
  value: string;
  label: string;
  count: number;
  href: string;
}

export interface DiscoverCollection {
  handle: string;
  title: string;
  productCount: number;
  image: PublicImage;
  href: string;
}

export interface DiscoverData {
  categories: DiscoverCategory[];
  collections: DiscoverCollection[];
}

/** One request per few minutes is plenty: the catalogue itself is cached for a minute on the server. */
const FRESH_MS = 5 * 60 * 1000;
let fetchedAt = 0;

/**
 * Categories and collections for the search overlay's empty state (real store data from
 * /api/search/discover). Loads when the overlay opens; null until it arrives or if it fails.
 */
export function useSearchDiscover(active: boolean): DiscoverData | null {
  const [data, setData] = useState<DiscoverData | null>(null);

  useEffect(() => {
    if (!active || Date.now() - fetchedAt < FRESH_MS) return;
    const controller = new AbortController();
    fetch("/api/search/discover", { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
      .then((body: DiscoverData) => {
        fetchedAt = Date.now();
        setData(body);
      })
      .catch(() => {
        // Optional: the overlay just shows the search box.
      });
    return () => controller.abort();
  }, [active]);

  return data;
}
