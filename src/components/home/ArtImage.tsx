"use client";

import { getImageProps } from "next/image";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { ResponsiveImage } from "@/lib/dogri/types";

/** Preview photos stop working when the preview ends, so they skip the optimizer (as StoreImage does). */
const isPreview = (url: string) => url.includes("/preview-photos/");

/**
 * Art-directed photo that fills its (positioned) parent: the desktop crop from 768px up, the
 * mobile crop below it. Built on a <picture>, so the browser downloads only the crop it shows
 * (two next/image elements would both load). `eager` marks the LCP image.
 *
 * If the image optimizer fails (for example its monthly quota is used up), both crops load
 * again straight from the store's CDN instead of leaving a broken image.
 */
export function ArtImage({
  image,
  alt,
  sizes = "100vw",
  eager = false,
  quality,
  className,
  style,
}: {
  image: ResponsiveImage;
  alt?: string;
  sizes?: string;
  eager?: boolean;
  quality?: number;
  className?: string;
  style?: CSSProperties;
}) {
  const [direct, setDirect] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);

  // A load that failed before hydration fired its error event with no handler attached:
  // replay it so the direct load still happens.
  useEffect(() => {
    const img = imgRef.current;
    if (!direct && img && img.complete && img.naturalWidth === 0) img.dispatchEvent(new Event("error"));
  }, [direct]);

  const common = {
    fill: true as const,
    sizes,
    quality,
    className,
    style,
    ...(eager ? { loading: "eager" as const, fetchPriority: "high" as const } : {}),
  };
  const desktop = getImageProps({
    ...common,
    src: image.desktop.url,
    alt: alt ?? image.desktop.alt,
    unoptimized: direct || isPreview(image.desktop.url),
  });
  const imgEvents = {
    ref: imgRef,
    onError: direct ? undefined : () => setDirect(true),
  };

  if (!image.mobile) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img key={direct ? "direct" : "optimized"} {...desktop.props} {...imgEvents} alt={desktop.props.alt} />;
  }

  const mobile = getImageProps({
    ...common,
    src: image.mobile.url,
    alt: alt ?? image.mobile.alt,
    unoptimized: direct || isPreview(image.mobile.url),
  });

  return (
    <picture key={direct ? "direct" : "optimized"}>
      <source media="(min-width: 768px)" srcSet={desktop.props.srcSet ?? String(desktop.props.src)} sizes={sizes} />
      <img {...mobile.props} {...imgEvents} alt={mobile.props.alt} />
    </picture>
  );
}
