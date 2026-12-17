import Image from "next/image";
import { BRAND } from "@/lib/constants";
import { cn } from "@/lib/utils";

/**
 * DOGRI wordmark. `tone="light"` is the white version for dark backgrounds.
 * Pass a height class (h-9, h-14…) in `className`; it defaults to h-10.
 */
export function Logo({
  tone = "brand",
  className,
  priority = false,
}: {
  tone?: "brand" | "light";
  className?: string;
  priority?: boolean;
}) {
  return (
    <Image
      src={tone === "light" ? BRAND.logo.white : BRAND.logo.src}
      alt={BRAND.name}
      width={BRAND.logo.width}
      height={BRAND.logo.height}
      priority={priority}
      // A small PNG: served as is, so it never depends on the image optimizer's quota.
      unoptimized
      className={cn("w-auto", className ?? "h-10")}
    />
  );
}
