"use client";

import Image, { type ImageProps } from "next/image";
import { useState } from "react";

/**
 * Photos the image optimizer could not serve (for example a 402 once the hosting plan's monthly
 * optimization quota is used up). They load straight from the store's CDN from then on, so a
 * photo shown again elsewhere (thumbnail, gallery, card) skips the failing request.
 */
const directUrls = new Set<string>();

const isRemote = (url: string) => /^https?:\/\//i.test(url);

/**
 * next/image for DOGRI image URLs. Preview photos stop working when the preview ends, so they
 * skip the image optimizer's persistent cache. If the optimizer fails on a photo, it is loaded
 * again unoptimized from the store's CDN instead of showing a broken image; the caller's
 * onError only runs when that direct load fails too.
 */
export function StoreImage({ src, alt, unoptimized, onError, ...props }: ImageProps) {
  const url = typeof src === "string" ? src : null;
  const isPreview = url !== null && url.includes("/preview-photos/");
  const [, setRetry] = useState(0);
  const direct = Boolean(unoptimized) || isPreview || (url !== null && directUrls.has(url));

  return (
    <Image
      // A new key mounts a fresh <img> for the direct load.
      key={direct ? "direct" : "optimized"}
      src={src}
      alt={alt}
      unoptimized={direct}
      {...props}
      onError={(event) => {
        if (!direct && url !== null && isRemote(url)) {
          directUrls.add(url);
          setRetry((n) => n + 1);
          return;
        }
        onError?.(event);
      }}
    />
  );
}
