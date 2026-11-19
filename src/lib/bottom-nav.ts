/**
 * Pages that keep the screen's bottom edge for their own bar, so the mobile bottom menu hides:
 * product pages (Add to bag bar) and checkout.
 */
export function hidesBottomNav(pathname: string): boolean {
  return pathname.startsWith("/products/") || pathname.startsWith("/checkout");
}
