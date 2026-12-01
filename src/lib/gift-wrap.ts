"use client";

import { useEffect, useState } from "react";
import type { GiftWrapOption } from "@/types/account";
import { formatPrice } from "@/lib/utils";

/** The store's gift wrap offer as the Store API publishes it (GET /store → giftWrap). */
export interface GiftWrapInfo {
  available: boolean;
  title: string;
  description: string;
  /** The first option's price. */
  price: number;
  allowMessage: boolean;
  options: GiftWrapOption[];
}

let cache: GiftWrapInfo | null = null;
let loading: Promise<GiftWrapInfo | null> | null = null;

/** Gift wrap settings, loaded once per page view (null while loading or when it fails). */
export function useGiftWrap(): GiftWrapInfo | null {
  const [data, setData] = useState<GiftWrapInfo | null>(cache);
  useEffect(() => {
    if (cache) return;
    loading ??= fetch("/api/gift-wrap")
      .then((r) => (r.ok ? (r.json() as Promise<GiftWrapInfo>) : null))
      .catch(() => null)
      .then((d) => (cache = d));
    let alive = true;
    void loading.then((d) => alive && setData(d));
    return () => {
      alive = false;
    };
  }, []);
  return data;
}

/** Is gift wrap offered at all (switched on with at least one option)? */
export const giftWrapOn = (g: GiftWrapInfo | null): g is GiftWrapInfo => Boolean(g?.available && g.options.length > 0);

/** "from ₹200" / "₹200" / "Free" — the cheapest way to wrap. */
export function giftWrapFrom(g: GiftWrapInfo): string {
  const prices = g.options.map((o) => o.price);
  const min = Math.min(...prices);
  if (min <= 0) return prices.some((p) => p > 0) ? "Free option available" : "Free";
  return prices.every((p) => p === min) ? formatPrice(min) : `from ${formatPrice(min)}`;
}

/** "₹50 per piece" style label for one gift wrap option. */
export function giftOptionPrice(o: GiftWrapOption): string {
  if (o.price <= 0) return "Free";
  if (o.chargeMode === "per_item") return `${formatPrice(o.price)} per piece`;
  if (o.chargeMode === "per_box") {
    return `${formatPrice(o.price)} per box${o.boxCapacity ? ` · up to ${o.boxCapacity} pieces each` : ""}`;
  }
  return `${formatPrice(o.price)} per order`;
}

/** What gift wrap costs for the ticked bag lines (before the server quote): pieces, units, amount. */
export function giftWrapEstimate(
  option: GiftWrapOption | null | undefined,
  lines: { quantity: number; giftWrap?: boolean; set?: unknown }[]
): { pieces: number; units: number; amount: number } | null {
  if (!option) return null;
  const pieces = lines.filter((l) => l.giftWrap && !l.set).reduce((n, l) => n + l.quantity, 0);
  if (pieces === 0) return null;
  const units =
    option.chargeMode === "per_item"
      ? pieces
      : option.chargeMode === "per_box"
        ? Math.ceil(pieces / (option.boxCapacity && option.boxCapacity > 0 ? option.boxCapacity : pieces))
        : 1;
  return { pieces, units, amount: Math.max(0, option.price) * units };
}

/** "₹50 × 2 = ₹100" for one bag line (per piece), else the option's own price label. */
export function giftLinePrice(option: GiftWrapOption, quantity: number, on: boolean): string {
  if (option.price <= 0) return "Free";
  if (option.chargeMode === "per_item") {
    return on && quantity > 1
      ? `${formatPrice(option.price)} × ${quantity} = ${formatPrice(option.price * quantity)}`
      : `${formatPrice(option.price)} per piece`;
  }
  return giftOptionPrice(option);
}
