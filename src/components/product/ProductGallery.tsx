"use client";

import { ChevronLeft, ChevronRight, Play, ZoomIn } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import { BodyPortal } from "@/components/product/BodyPortal";
import { Modal } from "@/components/ui/Modal";
import { StoreImage } from "@/components/ui/StoreImage";
import { cn } from "@/lib/utils";
import type { PublicImage } from "@/types";
import { photosForSet, usePdpSetStore } from "@/store/pdp-set-store";

const CONTROL = "grid h-9 w-9 place-items-center bg-ivory/90 text-charcoal transition-colors hover:bg-ivory";

/** Studio media can be a video (mp4/webm/mov): those play muted and looped in the gallery. */
const isVideo = (url: string) => /\.(mp4|webm|mov|m4v)(\?|#|$)/i.test(url);

/** How far the photo magnifies under the mouse. */
const ZOOM = 2.2;

/**
 * Product photos: a large photo with a column of square thumbnails on the left (desktop), a
 * scrolling strip of thumbnails below it (mobile and tablet), swipe on touch, arrow keys and a
 * zoom view.
 */
export function ProductGallery({
  images,
  title,
  handle,
}: {
  images: PublicImage[];
  title: string;
  handle?: string;
}) {
  const active = usePdpSetStore((state) => (handle && state.handle === handle ? state.setCode : ""));
  const shown = photosForSet(images, active);
  return <GalleryView key={active || "complete"} images={shown} title={title} />;
}

function GalleryView({ images, title }: { images: PublicImage[]; title: string }) {
  const [index, setIndex] = useState(0);
  const [zoomOpen, setZoomOpen] = useState(false);
  // Hover zoom (mouse only): the point under the cursor, in % of the photo, or null when off.
  const [lens, setLens] = useState<{ x: number; y: number } | null>(null);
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
      className={cn("grid grid-cols-1 gap-2", multiple && "lg:grid-cols-[76px_minmax(0,1fr)]")}
      role="region"
      aria-label={`${title} photos`}
    >
      {multiple && (
        <div className="hidden max-h-[760px] flex-col gap-1.5 overflow-y-auto lg:flex">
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
              <Thumb url={img.url} sizes="76px" />
            </button>
          ))}
        </div>
      )}

      <div className="min-w-0">
        <div
          data-product-photo
          className="group relative aspect-[3/4] img-skeleton overflow-hidden bg-sand outline-none"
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
              {isVideo(current.url) ? (
                <video
                  src={current.url}
                  className="h-full w-full object-cover"
                  autoPlay
                  muted
                  loop
                  playsInline
                  aria-label={current.alt || `${title} video`}
                />
              ) : (
                <div
                  className={cn("relative h-full w-full transition-transform duration-200 ease-out", lens ? "cursor-zoom-out" : "cursor-zoom-in")}
                  style={lens ? { transformOrigin: `${lens.x}% ${lens.y}%`, transform: `scale(${ZOOM})` } : undefined}
                  onPointerMove={(e) => {
                    if (e.pointerType !== "mouse") return;
                    const box = e.currentTarget.parentElement!.getBoundingClientRect();
                    setLens({
                      x: Math.min(100, Math.max(0, ((e.clientX - box.left) / box.width) * 100)),
                      y: Math.min(100, Math.max(0, ((e.clientY - box.top) / box.height) * 100)),
                    });
                  }}
                  onPointerLeave={() => setLens(null)}
                >
                  <StoreImage
                    src={current.url}
                    alt={current.alt || title}
                    fill
                    priority={index === 0}
                    className="img-fashion"
                    sizes="(max-width: 1023px) 100vw, 1100px"
                  />
                </div>
              )}
            </motion.div>
          </AnimatePresence>

          <button
            type="button"
            aria-label="Zoom photo"
            onClick={() => setZoomOpen(true)}
            className={cn(CONTROL, "absolute right-3 top-3 transition-opacity focus-visible:opacity-100 md:opacity-0 md:group-hover:opacity-100", lens && "md:!opacity-0")}
          >
            <ZoomIn className="h-4 w-4" strokeWidth={1.5} />
          </button>

          {multiple && (
            <>
              <button
                type="button"
                aria-label="Previous photo"
                onClick={() => go(index - 1)}
                className={cn(CONTROL, "absolute left-3 top-1/2 hidden -translate-y-1/2 transition-opacity md:grid", lens && "opacity-0")}
              >
                <ChevronLeft className="h-4 w-4" strokeWidth={1.5} />
              </button>
              <button
                type="button"
                aria-label="Next photo"
                onClick={() => go(index + 1)}
                className={cn(CONTROL, "absolute right-3 top-1/2 hidden -translate-y-1/2 transition-opacity md:grid", lens && "opacity-0")}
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
            className="scrollbar-hide mt-2 flex gap-1.5 overflow-x-auto overscroll-x-contain lg:hidden"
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
                <Thumb url={img.url} sizes="68px" />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Out of the sticky photo column, so the dialog sits above the sticky header. */}
      <BodyPortal>
        <Modal open={zoomOpen} onClose={() => setZoomOpen(false)} title={title}>
          <div className="relative aspect-[3/4] w-full bg-sand">
            {isVideo(current.url) ? (
              <video src={current.url} className="h-full w-full object-contain" controls autoPlay muted loop playsInline />
            ) : (
              <StoreImage
                src={current.url}
                alt={current.alt || title}
                fill
                className="img-contain"
                sizes="(max-width: 768px) 100vw, 800px"
              />
            )}
          </div>
        </Modal>
      </BodyPortal>
    </div>
  );
}

/** A gallery thumbnail: the photo, or a video's first frame with a play mark. */
function Thumb({ url, sizes }: { url: string; sizes: string }) {
  if (!isVideo(url)) return <StoreImage src={url} alt="" fill className="img-fashion" sizes={sizes} />;
  return (
    <>
      <video src={`${url}#t=0.1`} className="absolute inset-0 h-full w-full object-cover" muted playsInline preload="metadata" />
      <span className="absolute inset-0 grid place-items-center bg-charcoal/15">
        <span className="grid h-7 w-7 place-items-center rounded-full bg-ivory/90 text-charcoal">
          <Play className="h-3.5 w-3.5 translate-x-px fill-current" aria-hidden />
        </span>
      </span>
    </>
  );
}
