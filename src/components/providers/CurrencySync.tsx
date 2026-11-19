"use client";

import { useEffect } from "react";
import { useCurrencyStore } from "@/store/currency-store";

/** After hydration: restore the saved currency, then load today's rates and the geo suggestion. */
export function CurrencySync() {
  const applyFeed = useCurrencyStore((s) => s.applyFeed);
  useEffect(() => {
    void useCurrencyStore.persist.rehydrate();
    const controller = new AbortController();
    fetch("/api/currency", { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((body: { data?: { rates: Record<string, number>; suggested: string } } | null) => {
        if (body?.data) applyFeed(body.data.rates, body.data.suggested);
      })
      .catch(() => {
        // Keep the fallback rates.
      });
    return () => controller.abort();
  }, [applyFeed]);
  return null;
}
