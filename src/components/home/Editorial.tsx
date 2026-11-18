import { Reveal } from "@/components/motion/Motion";
import { ScrollIn } from "@/components/motion/ScrollIn";
import { EditorialCarousel } from "@/components/home/EditorialCarousel";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { StoreImage } from "@/components/ui/StoreImage";
import type { EditorialSection } from "@/lib/dogri/types";
import { cn } from "@/lib/utils";

/** Desktop columns for a photo grid: one row up to six photos, then it wraps at six. */
const GRID_COLS: Record<number, string> = {
  2: "md:grid-cols-2",
  3: "md:grid-cols-3",
  4: "md:grid-cols-4",
  5: "md:grid-cols-5",
};

/**
 * Editorial / photo section (Studio "editorial"): a calm photo grid ("Worn by You"), a single
 * wide photo, or a carousel with arrows. Photos have no links, so they are not clickable.
 */
export function Editorial({ section }: { section: EditorialSection }) {
  const { heading, body, images, layout } = section;
  const single = layout === "single" || images.length === 1;
  const carousel = layout === "carousel" && !single;

  if (!heading && !body.html && images.length === 0) return null;

  return (
    <section data-tone="ivory" className="bg-ivory py-12 md:py-16">
      {(heading || body.html) && (
        <div className="container-premium">
          {heading && <SectionTitle center title={heading} />}
          {body.html && (
            <Reveal className="mx-auto mt-4 max-w-xl text-center">
              <div
                className="dogri-rich-text text-[14px] leading-[1.9] text-charcoal/85 md:text-[15px]"
                dangerouslySetInnerHTML={{ __html: body.html }}
              />
            </Reveal>
          )}
        </div>
      )}

      {images.length > 0 && (
        <div className={cn("container-premium", (heading || body.html) && "mt-8 md:mt-10")}>
          {single ? (
            <ScrollIn>
              <div className="sa-wipe sa-zoom relative aspect-[4/3] overflow-hidden bg-sand md:aspect-[16/7]">
                <StoreImage
                  src={images[0].url}
                  alt={images[0].alt || heading}
                  fill
                  sizes="(max-width: 1440px) 100vw, 1440px"
                  className="object-cover object-center"
                />
              </div>
            </ScrollIn>
          ) : carousel ? (
            <EditorialCarousel images={images} alt={heading} />
          ) : (
            <ul
              className={cn(
                "grid gap-2 md:gap-3",
                images.length >= 6 ? "grid-cols-3 md:grid-cols-6" : "grid-cols-2",
                GRID_COLS[images.length]
              )}
            >
              {images.map((image, i) => (
                <li key={`${image.url}-${i}`}>
                  <ScrollIn delay={(i % 6) * 0.07}>
                    <div className="sa-wipe sa-zoom group relative aspect-[4/5] overflow-hidden bg-sand">
                      <StoreImage
                        src={image.url}
                        alt={image.alt || heading}
                        fill
                        sizes="(max-width: 767px) 34vw, 17vw"
                        className="object-cover object-[center_30%] transition-transform duration-[900ms] ease-out group-hover:scale-[1.04]"
                      />
                    </div>
                  </ScrollIn>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
