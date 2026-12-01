"use client";

import { useEffect, useState } from "react";

/**
 * A number that goes up whenever the shopper comes back to this tab (or window), so a page can
 * put it in its effect's deps and re-read its data — an order shipped from the admin panel shows
 * up without pressing refresh. At most once every 5 s.
 */
export function useRefreshTick(): number {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let last = Date.now();
    const bump = () => {
      if (document.visibilityState !== "visible") return;
      const now = Date.now();
      if (now - last < 5_000) return;
      last = now;
      setTick((t) => t + 1);
    };
    document.addEventListener("visibilitychange", bump);
    window.addEventListener("focus", bump);
    return () => {
      document.removeEventListener("visibilitychange", bump);
      window.removeEventListener("focus", bump);
    };
  }, []);
  return tick;
}
