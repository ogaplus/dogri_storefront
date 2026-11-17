"use client";

import { useReducedMotion as useMotionReducedMotion } from "motion/react";
import { useHydrated } from "./use-hydrated";

/**
 * The visitor's "reduce motion" setting, safe for server rendering. The server can't know the
 * setting, so the first client render reports false like the server did (no hydration mismatch)
 * and the real value applies right after hydration.
 */
export function useReducedMotion(): boolean {
  const reduce = useMotionReducedMotion();
  const hydrated = useHydrated();
  return hydrated && Boolean(reduce);
}
