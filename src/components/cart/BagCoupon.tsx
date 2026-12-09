"use client";

import { useState, type FormEvent } from "react";
import { Tag, X } from "lucide-react";
import { fieldInput, textAction } from "@/components/commerce/ui";
import { cn } from "@/lib/utils";
import { useHydrated } from "@/lib/use-hydrated";
import {
  COUPON_CODE_PATTERN,
  MAX_BAG_COUPONS,
  useCouponDraftStore,
} from "@/store/coupon-draft-store";

export function BagCoupon({ className }: { className?: string }) {
  const hydrated = useHydrated();
  const codes = useCouponDraftStore((s) => s.codes);
  const add = useCouponDraftStore((s) => s.add);
  const remove = useCouponDraftStore((s) => s.remove);
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const list = hydrated ? codes : [];
  const full = list.length >= MAX_BAG_COUPONS;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const code = value.trim().toUpperCase();
    if (!code) return;
    if (!COUPON_CODE_PATTERN.test(code)) {
      setError("Enter a valid code (letters, numbers, - or _).");
      return;
    }
    if (list.includes(code)) {
      setError("This code is already added.");
      return;
    }
    add(code);
    setValue("");
    setError(null);
  };

  return (
    <div className={cn("border-t border-border pt-5", className)}>
      <p className="mb-3 flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.14em]">
        <Tag className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden /> Coupon code
      </p>
      {!full && (
        <form onSubmit={submit} className="flex gap-2">
          <label htmlFor="bag-coupon" className="sr-only">
            Coupon code
          </label>
          <input
            id="bag-coupon"
            value={value}
            onChange={(e) => {
              setValue(e.target.value.toUpperCase());
              setError(null);
            }}
            placeholder="Enter code"
            autoComplete="off"
            spellCheck={false}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? "bag-coupon-error" : undefined}
            className={cn(fieldInput, "h-11 min-w-0 flex-1 bg-white uppercase tracking-[0.08em]")}
          />
          <button
            type="submit"
            disabled={!value.trim()}
            className="h-11 shrink-0 border border-charcoal px-5 text-[11.5px] font-semibold uppercase tracking-[0.16em] transition-colors hover:bg-charcoal hover:text-ivory disabled:cursor-not-allowed disabled:opacity-40"
          >
            Apply
          </button>
        </form>
      )}
      {error && (
        <p id="bag-coupon-error" className="mt-2 text-[12px] text-terracotta" role="alert">
          {error}
        </p>
      )}
      {list.length > 0 && (
        <ul className="mt-3 space-y-2">
          {list.map((code) => (
            <li
              key={code}
              className="flex items-center justify-between gap-3 border border-dashed border-terracotta/50 bg-white/70 px-3 py-2"
            >
              <span className="min-w-0">
                <span className="block font-mono text-[13px] font-semibold tracking-[0.08em] text-terracotta">{code}</span>
                <span className="block text-[11.5px] text-muted">Discount is checked and applied at checkout</span>
              </span>
              <button
                type="button"
                onClick={() => remove(code)}
                aria-label={`Remove ${code}`}
                className={cn(textAction, "inline-flex items-center gap-1")}
              >
                <X className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden /> Remove
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
