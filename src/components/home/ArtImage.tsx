import { getImageProps } from "next/image";
import type { CSSProperties } from "react";
import type { ResponsiveImage } from "@/lib/dogri/types";

/** Preview photos stop working when the preview ends, so they skip the optimizer (as StoreImage does). */
const isPreview = (url: string) => url.includes("/preview-photos/");

/**
 * Art-directed photo that fills its (positioned) parent: the desktop crop from 768px up, the
 * mobile crop below it. Built on a <picture>, so the browser downloads only the crop it shows
 * (two next/image elements would both load). `eager` marks the LCP image.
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
    unoptimized: isPreview(image.desktop.url),
  });

  if (!image.mobile) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img {...desktop.props} alt={desktop.props.alt} />;
  }

  const mobile = getImageProps({
    ...common,
    src: image.mobile.url,
    alt: alt ?? image.mobile.alt,
    unoptimized: isPreview(image.mobile.url),
  });

  return (
    <picture>
      <source media="(min-width: 768px)" srcSet={desktop.props.srcSet ?? String(desktop.props.src)} sizes={sizes} />
      <img {...mobile.props} alt={mobile.props.alt} />
    </picture>
  );
}
