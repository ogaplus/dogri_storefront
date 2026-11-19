import type { ProductCard } from "@/types";

/** Products that look alike in a row: same title (e.g. two "Blue Cotton Cord Set" listings). */
const lookKey = (p: ProductCard) => p.title.trim().toLowerCase();

/**
 * Reorders a row so look-alike products never sit side by side, keeping the original order as far
 * as possible (each item moves only as far as needed). Nothing is removed.
 */
export function spreadLookalikes<T extends ProductCard>(products: T[], gap = 3): T[] {
  const pending = [...products];
  const out: T[] = [];
  while (pending.length) {
    const recent = new Set(out.slice(-gap).map(lookKey));
    const i = pending.findIndex((p) => !recent.has(lookKey(p)));
    out.push(...pending.splice(i === -1 ? 0 : i, 1));
  }
  return out;
}
