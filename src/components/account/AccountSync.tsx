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

/** PUT that survives the page closing (keepalive) and never throws. */
async function putJson(path: string, body: unknown, keepalive: boolean): Promise<void> {
  try {
    await fetch(path, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
      keepalive,
    });
  } catch {
    // best effort; the next change saves again
  }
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

  // Save changes while signed in: quickly after each change, and flushed when the tab is hidden
  // or closed (keepalive), so a change is never lost by leaving the page right away.
  useEffect(() => {
    if (status !== "signed-in") return;
    let bagTimer: ReturnType<typeof setTimeout> | undefined;
    let wishTimer: ReturnType<typeof setTimeout> | undefined;
    let bagDirty = false;
    let wishDirty = false;

    const saveBag = (keepalive = false) => {
      clearTimeout(bagTimer);
      if (!bagDirty) return;
      bagDirty = false;
      void putJson("/api/account/bag", { items: bagPayload(useCartStore.getState().items) }, keepalive);
    };
    const saveWish = (keepalive = false) => {
      clearTimeout(wishTimer);
      if (!wishDirty) return;
      wishDirty = false;
      void putJson(
        "/api/account/wishlist",
        { handles: useWishlistStore.getState().items.map((w) => w.handle) },
        keepalive
      );
    };

    const unsubCart = useCartStore.subscribe((state, prev) => {
      if (!merged.current || state.items === prev.items) return;
      bagDirty = true;
      clearTimeout(bagTimer);
      bagTimer = setTimeout(() => saveBag(), 300);
    });
    const unsubWish = useWishlistStore.subscribe((state, prev) => {
      if (!merged.current || state.items === prev.items) return;
      wishDirty = true;
      clearTimeout(wishTimer);
      wishTimer = setTimeout(() => saveWish(), 300);
    });
    const flush = () => {
      saveBag(true);
      saveWish(true);
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") flush();
    };
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      unsubCart();
      unsubWish();
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", onVisibility);
      flush();
    };
  }, [status]);

  return null;
}
