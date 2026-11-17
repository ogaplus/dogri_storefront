"use client";

import { ChevronLeft, ChevronRight, ZoomIn } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import { BodyPortal } from "@/components/product/BodyPortal";
import { Modal } from "@/components/ui/Modal";
import { StoreImage } from "@/components/ui/StoreImage";
import { cn } from "@/lib/utils";
import type { PublicImage } from "@/types";

const CONTROL = "grid h-9 w-9 place-items-center bg-ivory/90 text-charcoal transition-colors hover:bg-ivory";

/**
 * Product photos: a large photo with a column of square thumbnails on the left (desktop), a
 * scrolling strip of thumbnails below it (mobile and tablet), swipe on touch, arrow keys and a
 * zoom view.
 */
export function ProductGallery({ images, title }: { images: PublicImage[]; title: string }) {
  const [index, setIndex] = useState(0);
  const [zoomOpen, setZoomOpen] = useState(false);
  const touchStartX = useRef<number | null>(null);
  const stripRef = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const count = images.length;
  const current = images[index] ?? images[0];

  // Swiping the big photo moves the strip so the chosen thumbnail stays in view. Only the strip
  // scrolls sideways; the page itself never jumps.
  useEffect(() => {
    const strip = stripRef.current;
    const thumb = strip?.children[index] as HTMLElement | undefined;
    if (!strip || !thumb) return;
    const left = thumb.offsetLeft - (strip.clientWidth - thumb.offsetWidth) / 2;
    strip.scrollTo({ left: Math.max(0, left), behavior: "smooth" });
  }, [index]);

  if (!current) {
    return (
      <div className="flex aspect-[3/4] items-center justify-center bg-sand text-[11px] uppercase tracking-[0.2em] text-muted">
        Photo coming soon
      </div>
    );
  }

  const go = (next: number) => setIndex((next + count) % count);
  const multiple = count > 1;

  return (
    <div
      className={cn("grid grid-cols-1 gap-3", multiple && "lg:grid-cols-[76px_minmax(0,1fr)]")}
      role="region"
      aria-label={`${title} photos`}
    >
      {multiple && (
        <div className="hidden max-h-[760px] flex-col gap-2.5 overflow-y-auto lg:flex">
          {images.map((img, i) => (
            <button
              key={`${img.url}-${i}`}
              type="button"
              onClick={() => setIndex(i)}
              aria-label={`Show photo ${i + 1} of ${count}`}
              aria-current={i === index}
              className={cn(
                "relative aspect-[4/5] w-full shrink-0 overflow-hidden border bg-sand transition-opacity",
                i === index ? "border-charcoal opacity-100" : "border-transparent opacity-60 hover:opacity-100"
              )}
            >
              <StoreImage src={img.url} alt="" fill className="img-fashion" sizes="76px" />
            </button>
          ))}
        </div>
      )}

      <div className="min-w-0">
        <div
          data-product-photo
          className="group relative aspect-[3/4] overflow-hidden bg-sand outline-none"
          tabIndex={multiple ? 0 : -1}
          onKeyDown={(e) => {
            if (!multiple) return;
            if (e.key === "ArrowLeft") go(index - 1);
            if (e.key === "ArrowRight") go(index + 1);
          }}
          onTouchStart={(e) => {
            touchStartX.current = e.touches[0].clientX;
          }}
          onTouchEnd={(e) => {
            if (touchStartX.current == null || !multiple) return;
            const delta = e.changedTouches[0].clientX - touchStartX.current;
            if (Math.abs(delta) > 40) go(delta > 0 ? index - 1 : index + 1);
            touchStartX.current = null;
          }}
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={`${current.url}-${index}`}
              className="absolute inset-0"
              initial={reduce ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={reduce ? undefined : { opacity: 0 }}
              transition={{ duration: 0.2 }}
            >
              <StoreImage
                src={current.url}
                alt={current.alt || title}
                fill
                priority={index === 0}
                className="img-fashion"
                sizes="(max-width: 1023px) 100vw, 50vw"
              />
            </motion.div>
          </AnimatePresence>

          <button
            type="button"
            aria-label="Zoom photo"
            onClick={() => setZoomOpen(true)}
            className={cn(CONTROL, "absolute right-3 top-3 transition-opacity focus-visible:opacity-100 md:opacity-0 md:group-hover:opacity-100")}
          >
            <ZoomIn className="h-4 w-4" strokeWidth={1.5} />
          </button>

          {multiple && (
            <>
              <button
                type="button"
                aria-label="Previous photo"
                onClick={() => go(index - 1)}
                className={cn(CONTROL, "absolute left-3 top-1/2 hidden -translate-y-1/2 md:grid")}
              >
                <ChevronLeft className="h-4 w-4" strokeWidth={1.5} />
              </button>
              <button
                type="button"
                aria-label="Next photo"
                onClick={() => go(index + 1)}
                className={cn(CONTROL, "absolute right-3 top-1/2 hidden -translate-y-1/2 md:grid")}
              >
                <ChevronRight className="h-4 w-4" strokeWidth={1.5} />
              </button>
              <span className="absolute bottom-3 right-3 bg-ivory/90 px-2 py-1 text-[10px] leading-none tracking-[0.18em] lg:hidden">
                {index + 1} / {count}
              </span>
            </>
          )}
        </div>

        {multiple && (
          <div
            ref={stripRef}
            className="scrollbar-hide mt-3 flex gap-2 overflow-x-auto overscroll-x-contain lg:hidden"
            role="group"
            aria-label="Choose a photo"
          >
            {images.map((img, i) => (
              <button
                key={`strip-${img.url}-${i}`}
                type="button"
                onClick={() => setIndex(i)}
                aria-label={`Show photo ${i + 1} of ${count}`}
                aria-current={i === index}
                className={cn(
                  "relative aspect-[4/5] w-[68px] shrink-0 overflow-hidden border bg-sand transition-opacity",
                  i === index ? "border-charcoal opacity-100" : "border-transparent opacity-60 hover:opacity-100"
                )}
              >
                <StoreImage src={img.url} alt="" fill className="img-fashion" sizes="68px" />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Out of the sticky photo column, so the dialog sits above the sticky header. */}
      <BodyPortal>
        <Modal open={zoomOpen} onClose={() => setZoomOpen(false)} title={title}>
          <div className="relative aspect-[3/4] w-full bg-sand">
            <StoreImage
              src={current.url}
              alt={current.alt || title}
              fill
              className="img-contain"
              sizes="(max-width: 768px) 100vw, 800px"
            />
          </div>
        </Modal>
      </BodyPortal>
    </div>
  );
}
