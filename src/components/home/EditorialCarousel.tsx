"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useRef } from "react";
import { ScrollIn } from "@/components/motion/ScrollIn";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import { StoreImage } from "@/components/ui/StoreImage";
import type { PublicImage } from "@/lib/dogri/types";

/** Photo carousel ("Shop the Look" style): native scroll-snap with square arrows beside it. */
export function EditorialCarousel({ images, alt }: { images: PublicImage[]; alt: string }) {
  const track = useRef<HTMLUListElement>(null);
  const reduce = useReducedMotion();

  const scrollByView = (dir: number) => {
    const el = track.current;
    if (!el) return;
    el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: reduce ? "auto" : "smooth" });
  };

  const arrow =
    "absolute top-1/2 z-10 hidden h-10 w-10 -translate-y-1/2 place-items-center border border-border bg-ivory/95 text-charcoal shadow-sm transition-colors hover:border-terracotta hover:bg-terracotta hover:text-ivory md:grid";

  return (
    <ScrollIn className="relative">
      <button type="button" aria-label="Previous photos" onClick={() => scrollByView(-1)} className={`${arrow} left-3`}>
        <ChevronLeft className="h-5 w-5" strokeWidth={1.4} />
      </button>
      <button type="button" aria-label="Next photos" onClick={() => scrollByView(1)} className={`${arrow} right-3`}>
        <ChevronRight className="h-5 w-5" strokeWidth={1.4} />
      </button>
      <ul ref={track} className="flex snap-x snap-mandatory gap-3 overflow-x-auto [scrollbar-width:none] md:gap-5 [&::-webkit-scrollbar]:hidden">
        {images.map((image, i) => (
          <li
            key={`${image.url}-${i}`}
            style={{ "--sa-delay": `${Math.min(i, 5) * 0.08}s` } as React.CSSProperties}
            className="w-[78%] shrink-0 snap-start sm:w-[44%] lg:w-[30%]"
          >
            <div className="sa-wipe sa-zoom relative aspect-[4/5] overflow-hidden bg-sand">
              <StoreImage
                src={image.url}
                alt={image.alt || alt}
                fill
                sizes="(max-width: 639px) 78vw, (max-width: 1023px) 44vw, 30vw"
                className="object-cover object-[center_30%]"
              />
            </div>
          </li>
        ))}
      </ul>
    </ScrollIn>
  );
}
