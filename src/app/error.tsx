"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/Button";

/** Shown when the store data cannot be loaded (for example the Store API is down). */
export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="container-premium flex flex-col items-center py-24 text-center md:py-32">
      <span aria-hidden className="flex items-center gap-3">
        <span className="h-px w-10 bg-terracotta/40" />
        <svg viewBox="0 0 100 100" className="h-5 w-5">
          <use href="#booti" />
        </svg>
        <span className="h-px w-10 bg-terracotta/40" />
      </span>
      <h1 className="display-title mt-6 text-[clamp(24px,3vw,34px)]">Something went wrong</h1>
      <p className="mt-3 max-w-sm text-[13.5px] leading-relaxed text-muted">
        We couldn&apos;t load this page right now. Please try again in a moment.
      </p>
      <Button type="button" variant="primary" onClick={reset} className="mt-9">
        Try again
      </Button>
    </div>
  );
}
