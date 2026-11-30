import type { Metadata } from "next";

/** Shopper-only page: kept out of search results. */
export const metadata: Metadata = { title: "Wishlist", robots: { index: false, follow: true } };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
