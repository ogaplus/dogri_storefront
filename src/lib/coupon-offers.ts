import { formatPrice } from "@/lib/utils";
import type { CouponOffer } from "@/types/account";

export function offerLine(o: CouponOffer): string {
  if (o.description) return o.description;
  const off = o.discountType === "fixed" ? `${formatPrice(o.discountValue)} off` : `${o.discountValue}% off`;
  const cap = o.discountType === "percent" && o.maxDiscount ? ` up to ${formatPrice(o.maxDiscount)}` : "";
  const min = o.minOrder > 0 ? ` on orders above ${formatPrice(o.minOrder)}` : "";
  return `${off}${cap}${min}`;
}

export function offerHint(o: CouponOffer): string {
  if (o.reason === "min_order" && o.shortBy) return `Add items worth ${formatPrice(Math.ceil(o.shortBy))} more to use this`;
  if (o.reason === "min_quantity" && o.shortBy) return `Add ${o.shortBy} more ${o.shortBy === 1 ? "piece" : "pieces"} to use this`;
  if (o.reason === "payment") return o.hint?.includes("cash on delivery") ? "For cash on delivery orders" : "Pay online to use this";
  return o.hint ?? "";
}
