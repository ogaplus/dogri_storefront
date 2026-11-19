"use client";

import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Form pieces shared by the chat's sign-in and callback steps. */

export const inputClass =
  "w-full rounded-xl border border-border bg-white px-3.5 py-3 text-base leading-snug text-charcoal outline-none placeholder:text-muted/70 focus:border-terracotta md:text-[14px]";

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="label-caps mb-1.5 block text-[11px] text-charcoal">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[12px] leading-snug text-muted">{hint}</span>}
    </label>
  );
}

export function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p className="rounded-xl border border-terracotta/30 bg-terracotta/5 px-3 py-2 text-[13px] leading-snug text-terracotta" role="alert">
      {message}
    </p>
  );
}

export function PrimaryButton({ className, children, ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...props}
      className={cn(
        "label-caps w-full rounded-full bg-terracotta px-4 py-3.5 text-[12px] text-ivory transition-colors hover:bg-terracotta-dark disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
    >
      {children}
    </button>
  );
}

export function LinkButton({ className, ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" {...props} className={cn("underline underline-offset-4 hover:text-terracotta", className)} />;
}
