"use client";

import { useSyncExternalStore } from "react";

/**
 * Phones (touch-first screens) can place a call from a `tel:` link; laptops and desktops usually
 * can't, so there we show the number instead of a "Call" button. Markup rendered on the server
 * should prefer the `pointer-coarse:` / `pointer-fine:` CSS variants (no flash); this hook is for
 * client-only UI.
 */
const QUERY = "(pointer: coarse)";

function subscribe(onChange: () => void) {
  const media = window.matchMedia(QUERY);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

export function useCanCall(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(QUERY).matches,
    () => true
  );
}
