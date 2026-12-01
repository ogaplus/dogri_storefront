import Link from "next/link";
import { StoreImage } from "@/components/ui/StoreImage";
import { btnBase } from "@/components/commerce/ui";
import { ctaOf } from "@/lib/dogri/links";
import type { PublicBanner } from "@/lib/dogri/types";
import { cn } from "@/lib/utils";

/**
 * Studio's "collection_top" banner as a wide tile inside the product grid: photo, heading,
 * supporting line and a square button. It fills the grid row it sits in. A banner that points at
 * the page you are already on keeps its text but drops the button.
 */
export function ListingBanner({
  banner,
  currentPath,
  className,
}: {
  banner: PublicBanner;
  currentPath: string;
  className?: string;
}) {
  const cta = ctaOf(banner.cta);
  const link = cta && cta.href !== currentPath ? cta : null;
  const light = banner.textTone === "light";

  return (
    <div
      className={cn(
        "relative isolate flex min-h-[260px] w-full overflow-hidden bg-sand md:min-h-[320px]",
        light ? "text-ivory" : "text-charcoal",
        className
      )}
    >
      <StoreImage
        src={banner.image.desktop.url}
        alt=""
        fill
        sizes="(max-width: 767px) 100vw, (max-width: 1279px) 66vw, 40vw"
        className={cn("object-cover object-center", banner.image.mobile && "hidden md:block")}
      />
      {banner.image.mobile && (
        <StoreImage src={banner.image.mobile.url} alt="" fill sizes="100vw" className="object-cover md:hidden" />
      )}
      <div
        aria-hidden
        className={cn(
          "absolute inset-0",
          light
            ? "bg-[linear-gradient(0deg,rgba(40,22,24,0.74)_0%,rgba(40,22,24,0.34)_55%,rgba(40,22,24,0.1)_100%)]"
            : "bg-[linear-gradient(0deg,rgba(255,255,255,0.92)_0%,rgba(255,255,255,0.55)_55%,rgba(255,255,255,0.2)_100%)]"
        )}
      />
      <div className="relative z-10 mt-auto flex w-full flex-col items-center p-6 text-center md:p-8">
        {banner.heading && (
          <h2 className="max-w-[18ch] font-serif text-[22px] leading-[1.25] tracking-[0.05em] md:text-[26px]">
            {banner.heading}
          </h2>
        )}
        {banner.supportingText && (
          <p className="mt-3 max-w-sm text-[13px] leading-relaxed opacity-90">{banner.supportingText}</p>
        )}
        {link && (
          <Link
            href={link.href}
            className={cn(
              btnBase,
              "mt-6 h-11 px-8 after:absolute after:inset-0 after:content-['']",
              light
                ? "bg-ivory text-charcoal hover:bg-white"
                : "border border-charcoal/60 text-charcoal hover:bg-charcoal hover:text-ivory"
            )}
          >
            {link.label}
          </Link>
        )}
      </div>
    </div>
  );
}
