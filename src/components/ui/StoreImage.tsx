import Image, { type ImageProps } from "next/image";

/**
 * next/image for DOGRI image URLs. Preview photos stop working when the preview ends, so they
 * skip the image optimizer's persistent cache.
 */
export function StoreImage({ src, alt, unoptimized, ...props }: ImageProps) {
  const isPreview = typeof src === "string" && src.includes("/preview-photos/");
  return <Image src={src} alt={alt} unoptimized={unoptimized || isPreview} {...props} />;
}
