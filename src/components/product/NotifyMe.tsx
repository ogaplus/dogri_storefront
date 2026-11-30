"use client";

import Link from "next/link";
import { useState } from "react";
import { BellRing, Check } from "lucide-react";
import { ApiError, api } from "@/lib/account-api";
import { useAccountStore } from "@/store/account-store";
import type { RestockRequest } from "@/types/account";

/**
 * "Email me when it's back" for sold-out sizes. Signed-in customers tap a size; one email goes out
 * when that size is on sale again. Guests are asked to sign in first.
 */
export function NotifyMe({ handle, soldOutSizes }: { handle: string; soldOutSizes: string[] }) {
  const status = useAccountStore((s) => s.status);
  const [requested, setRequested] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  if (soldOutSizes.length === 0) return null;

  const request = async (size: string) => {
    setBusy(size);
    setMessage(null);
    try {
      await api<RestockRequest>("POST", "/api/account/restock", { handle, size });
      setRequested((r) => ({ ...r, [size]: true }));
      setMessage(`Done. We'll email you when size ${size} is back.`);
    } catch (e) {
      setMessage(e instanceof ApiError ? e.message : "Couldn't save that. Please try again.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="mt-3 border border-border bg-white/60 px-3.5 py-3 text-[12.5px] leading-snug">
      <p className="flex items-center gap-2 font-semibold text-charcoal">
        <BellRing className="h-4 w-4 text-terracotta" strokeWidth={1.6} aria-hidden />
        Size sold out? Get an email when it&apos;s back.
      </p>
      {status === "signed-in" ? (
        <div className="mt-2.5 flex flex-wrap gap-2">
          {soldOutSizes.map((size) => (
            <button
              key={size}
              type="button"
              disabled={busy !== null || requested[size]}
              onClick={() => void request(size)}
              className="inline-flex h-8 items-center gap-1.5 border border-charcoal/30 bg-white px-3 text-[12px] font-semibold transition-colors hover:border-terracotta hover:text-terracotta disabled:opacity-70"
            >
              {requested[size] ? <Check className="h-3.5 w-3.5" aria-hidden /> : null}
              {busy === size ? "Saving…" : requested[size] ? `${size} · we'll email you` : `Notify me · ${size}`}
            </button>
          ))}
        </div>
      ) : status === "guest" ? (
        <p className="mt-2">
          <Link href="/account" className="font-semibold underline underline-offset-4 hover:text-terracotta">
            Sign in
          </Link>{" "}
          and tap a sold-out size to be told when it&apos;s back.
        </p>
      ) : null}
      {message ? (
        <p className="mt-2 text-[12px]" role="status">
          {message}
        </p>
      ) : null}
    </div>
  );
}
