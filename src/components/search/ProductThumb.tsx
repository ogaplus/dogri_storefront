"use client";

import { Shirt } from "lucide-react";
import { useEffect, useState } from "react";
import { StoreImage } from "@/components/ui/StoreImage";
import { cn } from "@/lib/utils";
import type { PublicImage } from "@/types";

/**
 * Product photo for search suggestions. These sit on screen the moment they are rendered, so the
 * browser must not hold them back (no lazy loading, high priority) behind the page's own images.
 * A thumbnail never shows as an empty box: it pulses while loading, and if the image optimizer
 * fails or stalls (6 s) it retries once straight from the store's CDN, then shows a neutral tile.
 *
 * The parent must be `position: relative` with a size (the photo is `fill`).
 */
export function ProductThumb({
  image,
  title,
  sizes,
  className,
}: {
  image: PublicImage | null;
  title: string;
  sizes: string;
  className?: string;
}) {
  const [state, setState] = useState<"loading" | "ready" | "direct" | "failed">("loading");

  // The optimizer can stall without failing: give up on it after a while.
  useEffect(() => {
    if (state !== "loading") return;
    const timer = window.setTimeout(() => setState("direct"), 6000);
    return () => window.clearTimeout(timer);
  }, [state]);

  if (!image || state === "failed") {
    return (
      <span className="absolute inset-0 grid place-items-center bg-sand text-charcoal/30" aria-hidden>
        <Shirt className="h-1/3 w-1/3 max-h-8 max-w-8" strokeWidth={1.2} />
      </span>
    );
  }

  return (
    <>
      {state !== "ready" && <span className="absolute inset-0 animate-pulse bg-sand" aria-hidden />}
      <StoreImage
        // A new key makes React mount a fresh <img> for the retry.
        key={state === "direct" ? "direct" : "optimized"}
        src={image.url}
        alt={image.alt || title}
        fill
        sizes={sizes}
        loading="eager"
        fetchPriority="high"
        unoptimized={state === "direct"}
        className={cn("img-fashion transition-[opacity,transform] duration-500", state === "ready" ? "opacity-100" : "opacity-0", className)}
        onLoad={() => setState("ready")}
        onError={() => setState((s) => (s === "direct" ? "failed" : "direct"))}
      />
    </>
  );
}
