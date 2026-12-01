"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useRefreshTick } from "@/lib/use-refresh-tick";

/**
 * Coming back to the tab re-renders the server parts of the page (stock, prices, content) so
 * nothing needs a manual refresh. Client-fetched account pages use useRefreshTick themselves.
 */
export function FocusRefresh() {
  const router = useRouter();
  const tick = useRefreshTick();
  useEffect(() => {
    if (tick > 0) router.refresh();
  }, [tick, router]);
  return null;
}
