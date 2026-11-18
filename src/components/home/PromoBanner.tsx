import Link from "next/link";
import { ArtImage } from "@/components/home/ArtImage";
import { ScrollIn } from "@/components/motion/ScrollIn";
import { ctaOf } from "@/lib/dogri/links";
import type { PublicBanner } from "@/lib/dogri/types";
import { cn } from "@/lib/utils";

/**
 * Campaign banner from Storefront Studio: an edge-to-edge photo with a short centred line and
 * an underlined "Shop now" link; the whole banner is clickable when it has a link. `compact` is
 * the slimmer strip used for "home_strip" banners.
 */
export function PromoBanner({ banner, compact = false }: { banner: PublicBanner; compact?: boolean }) {
  const cta = ctaOf(banner.cta);
  const light = banner.textTone === "light";

  return (
    <ScrollIn data-tone="ivory">
      <section
        className={cn(
          "sa-wipe sa-zoom relative isolate w-full overflow-hidden bg-sand",
          compact
            ? "min-h-[200px] md:min-h-[220px]"
            : "min-h-[400px] md:aspect-[8/3] md:min-h-0 md:max-h-[min(70vh,680px)]"
        )}
      >
        <ArtImage
          image={banner.image}
          alt={banner.image.desktop.alt || banner.heading}
          sizes="100vw"
          className="-z-10 object-cover object-center"
        />
        <div
          aria-hidden
          className={cn(
            "absolute inset-0 -z-10",
            light
              ? "bg-linear-to-t from-wine-deep/55 via-wine-deep/25 to-wine-deep/15"
              : "bg-linear-to-t from-ivory/75 via-ivory/40 to-ivory/20"
          )}
        />
        <div
          className={cn(
            "container-premium flex h-full min-h-[inherit] items-center justify-center text-center",
            compact ? "py-10" : "py-16 md:absolute md:inset-0 md:py-0",
            light ? "text-ivory" : "text-charcoal"
          )}
        >
          <div className="max-w-2xl">
            {banner.heading && (
              <h2
                className={cn(
                  "text-balance font-serif font-normal leading-tight tracking-[0.03em]",
                  compact ? "text-[20px] md:text-[24px]" : "text-[26px] md:text-[38px]"
                )}
              >
                {banner.heading}
              </h2>
            )}
            {banner.supportingText && (
              <p className={cn("mx-auto mt-3 max-w-md leading-relaxed opacity-90", compact ? "text-[13px]" : "text-[13px] md:text-[15px]")}>
                {banner.supportingText}
              </p>
            )}
            {cta && (
              <span className="label-caps mt-5 inline-block border-b border-current pb-1 text-[12px] md:text-[13px]">
                {cta.label}
              </span>
            )}
          </div>
        </div>
        {cta && (
          <Link
            href={cta.href}
            aria-label={banner.heading ? `${cta.label}: ${banner.heading}` : cta.label}
            className="absolute inset-0 z-10"
          />
        )}
      </section>
    </ScrollIn>
  );
}
