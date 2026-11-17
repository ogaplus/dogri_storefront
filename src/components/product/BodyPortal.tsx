"use client";

import { useSyncExternalStore } from "react";
import { createPortal } from "react-dom";

const subscribe = () => () => {};

/**
 * Renders its children at the end of <body>. The product columns are `position: sticky`, which
 * makes each one its own stacking context: a dialog left inside would sit underneath the sticky
 * header instead of above it. Nothing is rendered on the server or during hydration.
 */
export function BodyPortal({ children }: { children: React.ReactNode }) {
  const mounted = useSyncExternalStore(
    subscribe,
    () => true,
    () => false
  );
  return mounted ? createPortal(children, document.body) : null;
}
