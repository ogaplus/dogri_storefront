import Link from "next/link";
import { Reveal } from "@/components/motion/Motion";
import { ScrollIn } from "@/components/motion/ScrollIn";
import { StoreImage } from "@/components/ui/StoreImage";
import type { Cta } from "@/lib/dogri/links";
import type { PublicImage } from "@/lib/dogri/types";
import { splitAccent } from "@/lib/text";
import { cn } from "@/lib/utils";

interface ImageTextProps {
  eyebrow: string;
  heading: string;
  bodyHtml: string;
  cta: Cta | null;
  image: PublicImage | null;
  imagePosition: "left" | "right";
}

/**
 * Story block (Studio "image & text"): on the homepage it is the craft story. A tall photo on
 * one side, and on the other a small kicker, a serif title, the copy (list items become
 * numbered points) and an underlined link. Beige band, no ornament.
 */
export function ImageText({ eyebrow, heading, bodyHtml, cta, image, imagePosition }: ImageTextProps) {
  const [main, accent] = splitAccent(heading);
  const left = imagePosition === "left";

  return (
    <section data-tone="sand" className="bg-sand/60 py-14 md:py-24">
      <div className="container-premium">
        <div className={cn("grid grid-cols-1 items-center gap-10 lg:gap-20", image && "lg:grid-cols-2")}>
          {image && (
            <ScrollIn className={cn("mx-auto w-full max-w-[520px]", left ? "lg:order-1 lg:justify-self-end" : "lg:order-2 lg:justify-self-start")}>
              <div className="sa-wipe sa-zoom relative aspect-[4/5] overflow-hidden bg-sand">
                <StoreImage
                  src={image.url}
                  alt={image.alt || heading}
                  fill
                  className="object-cover object-[center_30%]"
                  sizes="(max-width: 1023px) 100vw, 520px"
                />
              </div>
            </ScrollIn>
          )}
          <Reveal delay={0.1} className={cn("max-w-xl", !image && "mx-auto text-center", left ? "lg:order-2" : "lg:order-1")}>
            {eyebrow && <p className="kicker">{eyebrow}</p>}
            {heading && (
              <h2 className="display-title mt-4 text-[26px] leading-[1.2] md:text-[36px]">
                {main && <>{main} </>}
                <span className="accent">{accent}</span>
              </h2>
            )}
            {bodyHtml && (
              <div
                className="dogri-rich-text craft-body mt-6 text-[14px] leading-[1.9] text-charcoal/85 md:text-[15px]"
                dangerouslySetInnerHTML={{ __html: bodyHtml }}
              />
            )}
            {cta && (
              <Link
                href={cta.href}
                className="label-caps mt-8 inline-block border-b border-charcoal pb-1 text-[12px] transition-colors hover:border-terracotta hover:text-terracotta"
              >
                {cta.label}
              </Link>
            )}
          </Reveal>
        </div>
      </div>
    </section>
  );
}
