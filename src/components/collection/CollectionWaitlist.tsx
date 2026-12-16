"use client";

import Link from "next/link";
import { useState } from "react";
import { btnPrimary, eyebrow, fieldInput, textAction } from "@/components/commerce/ui";
import { Spinner } from "@/components/ui/Loader";
import { cn } from "@/lib/utils";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function CollectionWaitlist({ handle, title }: { handle: string; title: string }) {
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const name = title.trim() || "This collection";

  const submit = async () => {
    const value = email.trim();
    if (!EMAIL_RE.test(value)) {
      setError("Enter a valid email address.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/support/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: value,
          collection: handle,
          sourcePath: `/collections/${handle}`,
          website: website || undefined,
        }),
      });
      if (!res.ok) {
        const json = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
        throw new Error(json?.error?.message || "Couldn't save your email. Please try again.");
      }
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't save your email. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col items-center px-4 py-16 text-center md:py-24">
      <p className={eyebrow}>Coming soon</p>
      <h2 className="mt-3 font-serif text-[24px] tracking-[0.04em] md:text-[30px]">{name} is almost here</h2>
      {done ? (
        <p role="status" className="mt-4 max-w-md text-[13px] leading-relaxed text-charcoal">
          You&apos;re on the list. We&apos;ll email you as soon as {name} goes live.
        </p>
      ) : (
        <>
          <p className="mt-4 max-w-md text-[13px] leading-relaxed text-muted">
            It isn&apos;t live yet. Leave your email and we&apos;ll let you know the moment it is.
          </p>
          <form
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              void submit();
            }}
            className="mt-8 flex w-full max-w-md flex-col gap-2 sm:flex-row"
          >
            <label className="flex-1">
              <span className="sr-only">Email address</span>
              <input
                type="email"
                inputMode="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="Your email"
                aria-invalid={error ? true : undefined}
                className={fieldInput}
              />
            </label>
            <input
              type="text"
              tabIndex={-1}
              autoComplete="off"
              aria-hidden
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              className="hidden"
            />
            <button type="submit" disabled={busy} className={cn(btnPrimary, "h-[46px] shrink-0 px-8")}>
              {busy ? <Spinner /> : "Notify me"}
            </button>
          </form>
          {error && (
            <p role="alert" className="mt-3 text-[12px] text-terracotta">
              {error}
            </p>
          )}
        </>
      )}
      <Link href="/collections/all" className={cn(textAction, "mt-10")}>
        Explore all styles
      </Link>
    </div>
  );
}
