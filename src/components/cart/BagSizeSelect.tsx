"use client";

import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { sizeLabel, useSizeOptions } from "@/lib/sizes";
import { MAX_QUANTITY, useCartStore } from "@/store/cart-store";
import type { CartItem } from "@/types";

/**
 * One labelled pill, e.g. "Size: XL ⌄" or "Qty: 1 ⌄", the way big fashion sites show a bag line.
 * A real <select> sits invisibly on top, so it opens the phone's native picker and works with a
 * keyboard and screen readers.
 */
function Pill({
  label,
  value,
  ariaLabel,
  children,
  onChange,
  current,
}: {
  label: string;
  value: string;
  ariaLabel: string;
  children: React.ReactNode;
  onChange?: (value: string) => void;
  current: string;
}) {
  const interactive = Boolean(onChange);
  return (
    <span
      className={cn(
        "relative inline-flex h-8 items-center gap-1 rounded-md border bg-white pl-3 text-[12.5px] leading-none text-charcoal",
        interactive ? "border-charcoal/25 pr-2 transition-colors focus-within:border-charcoal hover:border-charcoal" : "border-charcoal/15 pr-3"
      )}
    >
      <span className="text-muted">{label}:</span>
      <span className="max-w-[11rem] truncate font-semibold">{value}</span>
      {interactive && <ChevronDown className="h-3.5 w-3.5 shrink-0" strokeWidth={2} aria-hidden />}
      {interactive && (
        <select
          aria-label={ariaLabel}
          value={current}
          onChange={(e) => onChange?.(e.target.value)}
          className="absolute inset-0 h-full w-full cursor-pointer appearance-none opacity-0"
        >
          {children}
        </select>
      )}
    </span>
  );
}

/**
 * Size and quantity of a bag line: "Size: XL ⌄" (switches size / set, price follows) and
 * "Qty: 1 ⌄". Older bag lines without the product's option list show the size without a picker.
 */
export function BagLineControls({ item, soldOut = false, className = "" }: { item: CartItem; soldOut?: boolean; className?: string }) {
  const changeSize = useCartStore((s) => s.changeSize);
  const updateQuantity = useCartStore((s) => s.updateQuantity);
  const names = useSizeOptions();
  const options = item.options ?? [];
  const canChangeSize = !item.set && options.length > 1;

  return (
    <div className={cn("flex flex-wrap items-center gap-2", className)}>
      <Pill
        label="Size"
        value={sizeLabel(item.size, names)}
        current={item.size}
        ariaLabel={`Change size of ${item.title}`}
        onChange={canChangeSize ? (code) => changeSize(item.id, code) : undefined}
      >
        {options.map((o) => (
          <option key={o.code} value={o.code} disabled={o.availability === "Sold Out" && o.code !== item.size}>
            {sizeLabel(o.code, names)}
            {o.availability === "Sold Out" ? " — sold out" : ""}
          </option>
        ))}
      </Pill>
      {!soldOut && (
        <Pill
          label="Qty"
          value={String(item.quantity)}
          current={String(item.quantity)}
          ariaLabel={`Quantity of ${item.title}`}
          onChange={(q) => updateQuantity(item.id, Number(q))}
        >
          {/* 0 takes the item out of the bag (same as the trash button). */}
          <option value={0}>0 (Remove)</option>
          {Array.from({ length: Math.max(MAX_QUANTITY, item.quantity) }, (_, i) => i + 1).map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </Pill>
      )}
    </div>
  );
}
