"use client";

import { useEffect, useRef } from "react";
import { api } from "@/lib/account-api";
import { useAccountStore } from "@/store/account-store";
import { cartItemId, useCartStore } from "@/store/cart-store";
import { useWishlistStore } from "@/store/wishlist-store";
import type { CartItem, ProductLine, WishlistItem } from "@/types";

interface ServerBag {
  bag: { handle: string; size: string; quantity: number }[];
  wishlist: string[];
}

async function loadLines(handles: string[]): Promise<ProductLine[]> {
  const unique = [...new Set(handles)];
  const lines: ProductLine[] = [];
  for (let i = 0; i < unique.length; i += 24) {
    const chunk = unique.slice(i, i + 24).join(",");
    const res = await fetch(`/api/products/lines?handles=${encodeURIComponent(chunk)}`);
    if (res.ok) lines.push(...((await res.json()) as { items: ProductLine[] }).items);
  }
  return lines;
}

// Demo set-combination lines stay on this device: the account bag only knows complete suits.
const bagPayload = (items: CartItem[]) =>
  items.filter((item) => !item.set).map(({ handle, size, quantity }) => ({ handle, size, quantity }));

/**
 * Keeps the bag and wishlist on the customer's account:
 * - on sign-in, merges this device's bag/wishlist with the saved ones (larger quantity wins);
 * - while signed in, saves every change (debounced).
 */
export function AccountSync() {
  const status = useAccountStore((s) => s.status);
  const refresh = useAccountStore((s) => s.refresh);
  const cartHydrated = useCartStore((s) => s.hydrated);
  const wishHydrated = useWishlistStore((s) => s.hydrated);
  const merged = useRef(false);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  // Merge once per sign-in, after local storage has loaded.
  useEffect(() => {
    if (status !== "signed-in") {
      merged.current = false;
      return;
    }
    if (merged.current || !cartHydrated || !wishHydrated) return;
    merged.current = true;

    void (async () => {
      try {
        const server = await api<ServerBag>("GET", "/api/account/bag");
        const local = useCartStore.getState().items;
        const localWish = useWishlistStore.getState().items;

        const missing = [
          ...server.bag.map((b) => b.handle).filter((h) => !local.some((i) => i.handle === h)),
          ...server.wishlist.filter((h) => !localWish.some((w) => w.handle === h)),
        ];
        const lines = missing.length ? await loadLines(missing) : [];
        const lineFor = (handle: string) => lines.find((l) => l.handle === handle);

        const items = local.map((item) => ({ ...item })); // never mutate store state
        for (const saved of server.bag) {
          const id = cartItemId(saved.handle, saved.size as CartItem["size"]);
          const existing = items.find((i) => i.id === id);
          if (existing) {
            existing.quantity = Math.max(existing.quantity, saved.quantity);
            continue;
          }
          const line = lineFor(saved.handle);
          const option = line?.options.find((o) => o.code === saved.size);
          if (!line || !option) continue;
          items.push({
            id,
            handle: line.handle,
            title: line.title,
            image: line.image,
            size: option.code,
            quantity: saved.quantity,
            price: option.price,
            compareAtPrice: option.compareAtPrice,
            availability: option.availability,
          });
        }

        const wishlist: WishlistItem[] = [...localWish];
        for (const handle of server.wishlist) {
          if (wishlist.some((w) => w.handle === handle)) continue;
          const line = lineFor(handle);
          if (!line) continue;
          wishlist.push({
            handle,
            title: line.title,
            image: line.image,
            price: line.priceFrom,
            compareAtPrice: line.compareAtPriceFrom,
            addedAt: new Date().toISOString(),
          });
        }

        useCartStore.setState({ items });
        useWishlistStore.setState({ items: wishlist });
        await api("PUT", "/api/account/bag", { items: bagPayload(items) });
        await api("PUT", "/api/account/wishlist", { handles: wishlist.map((w) => w.handle) });
      } catch {
        // Saving the bag is best effort; the next change will try again.
      }
    })();
  }, [status, cartHydrated, wishHydrated]);

  // Save changes while signed in.
  useEffect(() => {
    if (status !== "signed-in") return;
    let bagTimer: ReturnType<typeof setTimeout> | undefined;
    let wishTimer: ReturnType<typeof setTimeout> | undefined;
    const unsubCart = useCartStore.subscribe((state, prev) => {
      if (!merged.current || state.items === prev.items) return;
      clearTimeout(bagTimer);
      bagTimer = setTimeout(() => {
        void api("PUT", "/api/account/bag", { items: bagPayload(useCartStore.getState().items) }).catch(
          () => undefined
        );
      }, 800);
    });
    const unsubWish = useWishlistStore.subscribe((state, prev) => {
      if (!merged.current || state.items === prev.items) return;
      clearTimeout(wishTimer);
      wishTimer = setTimeout(() => {
        void api("PUT", "/api/account/wishlist", {
          handles: useWishlistStore.getState().items.map((w) => w.handle),
        }).catch(() => undefined);
      }, 800);
    });
    return () => {
      unsubCart();
      unsubWish();
      clearTimeout(bagTimer);
      clearTimeout(wishTimer);
    };
  }, [status]);

  return null;
}
