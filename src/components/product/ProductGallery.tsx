"use client";

import { ChevronLeft, ChevronRight, Play, Volume2, VolumeX, ZoomIn } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import { BodyPortal } from "@/components/product/BodyPortal";
import { Modal } from "@/components/ui/Modal";
import { StoreImage } from "@/components/ui/StoreImage";
import { photoFit, PHOTO_FIT_CLASS } from "@/lib/photo-fit";
import { cn } from "@/lib/utils";
import type { PublicImage } from "@/types";
import { photosForSet, usePdpSetStore } from "@/store/pdp-set-store";

// The hairline keeps the buttons visible where they sit on the page-coloured bands beside a whole photo.
const CONTROL =
  "grid h-9 w-9 place-items-center border border-charcoal/10 bg-ivory/90 text-charcoal transition-colors hover:bg-ivory";

/** Photo shapes (width / height) measured so far, so a photo shown again appears at once. */
const photoRatios = new Map<string, number>();

/**
 * The main gallery photo, fitted by its own shape (see photoFit in lib/photo-fit). Product photos come without a
 * size, so the shape is read when the photo loads; until then it stays hidden behind the box's
 * loading shimmer, so it never shows cropped first and then jumps.
 */
function FittedPhoto({ src, alt, priority, sizes }: { src: string; alt: string; priority: boolean; sizes: string }) {
  const boxRef = useRef<HTMLSpanElement>(null);
  const [photoRatio, setPhotoRatio] = useState<number | null>(() => photoRatios.get(src) ?? null);
  const [boxRatio, setBoxRatio] = useState<number | null>(null);

  // The box changes shape with the screen (its height follows the window on desktop).
  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (width > 0 && height > 0) setBoxRatio(width / height);
    });
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  const fit = photoRatio !== null && boxRatio !== null ? photoFit(photoRatio, boxRatio) : null;

  return (
    // The bands beside a whole photo take the page's own background (covering the loading
    // shimmer), so they read as page and only the photo shows.
    <span ref={boxRef} className={cn("absolute inset-0 block", fit && "bg-background")}>
      <StoreImage
        src={src}
        alt={alt}
        fill
        priority={priority}
        sizes={sizes}
        className={fit ? PHOTO_FIT_CLASS[fit] : "photo-fit-pending object-cover object-top"}
        onLoad={(event) => {
          const img = event.currentTarget;
          if (img.naturalWidth > 0 && img.naturalHeight > 0) {
            const ratio = img.naturalWidth / img.naturalHeight;
            photoRatios.set(src, ratio);
            setPhotoRatio(ratio);
          }
        }}
      />
    </span>
  );
}

/** Studio media can be a video (mp4/webm/mov): those play muted and looped in the gallery. */
/** A gallery item: a photo, or a video (reel) when the Store says so. */
type GalleryItem = PublicImage & {
  type?: "image" | "video";
  mimeType?: string | null;
  posterUrl?: string | null;
  durationMs?: number | null;
};

/** 0:24 style length for a video badge. */
function videoLength(ms: number | null | undefined): string | null {
  if (!ms || ms <= 0) return null;
  const s = Math.max(1, Math.round(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
const isVideo = (item: GalleryItem) =>
  item.type === "video" || Boolean(item.mimeType?.startsWith("video/")) || /\.(mp4|webm|mov|m4v)(\?|#|$)/i.test(item.url);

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
  images: GalleryItem[];
  title: string;
  handle?: string;
}) {
  const active = usePdpSetStore((state) => (handle && state.handle === handle ? state.setCode : ""));
  const forSet = photosForSet(images, active);
  // Every photo first, then the video(s): a product's video always sits at the end of the gallery.
  const shown = [...forSet.filter((item) => !isVideo(item)), ...forSet.filter(isVideo)];
  return <GalleryView key={active || "complete"} images={shown} title={title} />;
}

function GalleryView({ images, title }: { images: GalleryItem[]; title: string }) {
  const [index, setIndex] = useState(0);
  const [zoomOpen, setZoomOpen] = useState(false);
  // Hover zoom (mouse only): the point under the cursor, in % of the photo, or null when off.
  const [lens, setLens] = useState<{ x: number; y: number } | null>(null);
  // Videos start muted (so they can autoplay); the shopper can turn the sound on.
  const [muted, setMuted] = useState(true);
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
        <div className="hidden max-h-[min(760px,calc(100svh_-_80px))] flex-col gap-1.5 overflow-y-auto lg:flex">
          {images.map((img, i) => (
            <button
              key={`${img.url}-${i}`}
              type="button"
              onClick={() => setIndex(i)}
              aria-label={`Show ${isVideo(img) ? "video" : "photo"} ${i + 1} of ${count}`}
              aria-current={i === index}
              className={cn(
                "relative aspect-[4/5] w-full shrink-0 overflow-hidden border bg-sand transition-opacity",
                i === index ? "border-charcoal opacity-100" : "border-transparent opacity-60 hover:opacity-100"
              )}
            >
              <Thumb item={img} sizes="76px" />
            </button>
          ))}
        </div>
      )}

      <div className="min-w-0 @container">
        {/* Desktop: same width, but never taller than the screen below the stuck header (it gives up
            at most 15% of the height). The photo inside keeps its head and feet: FittedPhoto shows it
            whole whenever filling the box would trim more than a sliver. */}
        <div
          data-product-photo
          className="group relative aspect-[3/4] img-skeleton overflow-hidden bg-sand outline-none lg:aspect-auto lg:h-[clamp(113.33cqw,calc(100svh_-_80px),133.33cqw)]"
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
              {isVideo(current) ? (
                <div className="relative h-full w-full">
                  <video
                    src={current.url}
                    poster={current.posterUrl ?? undefined}
                    className="h-full w-full object-cover"
                    autoPlay
                    muted={muted}
                    loop
                    playsInline
                    preload="auto"
                    aria-label={current.alt || `${title} video`}
                  />
                  <span className="pointer-events-none absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-charcoal/70 px-2.5 py-1 text-[11px] font-medium uppercase tracking-[0.12em] text-ivory backdrop-blur-sm">
                    <Play className="h-3 w-3 fill-current" aria-hidden />
                    Video
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setMuted((m) => !m);
                    }}
                    aria-label={muted ? "Turn sound on" : "Turn sound off"}
                    aria-pressed={!muted}
                    className="absolute bottom-3 right-3 grid h-10 w-10 place-items-center rounded-full bg-charcoal/70 text-ivory backdrop-blur-sm transition-colors hover:bg-charcoal/85"
                  >
                    {muted ? <VolumeX className="h-4 w-4" aria-hidden /> : <Volume2 className="h-4 w-4" aria-hidden />}
                  </button>
                </div>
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
                  <FittedPhoto
                    src={current.url}
                    alt={current.alt || title}
                    priority={index === 0}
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
                aria-label={`Show ${isVideo(img) ? "video" : "photo"} ${i + 1} of ${count}`}
                aria-current={i === index}
                className={cn(
                  "relative aspect-[4/5] w-[68px] shrink-0 overflow-hidden border bg-sand transition-opacity",
                  i === index ? "border-charcoal opacity-100" : "border-transparent opacity-60 hover:opacity-100"
                )}
              >
                <Thumb item={img} sizes="68px" />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Out of the sticky photo column, so the dialog sits above the sticky header. */}
      <BodyPortal>
        <Modal open={zoomOpen} onClose={() => setZoomOpen(false)} title={title}>
          <div className="relative aspect-[3/4] w-full bg-sand">
            {isVideo(current) ? (
              <video
                src={current.url}
                poster={current.posterUrl ?? undefined}
                className="h-full w-full bg-charcoal object-contain"
                controls
                autoPlay
                loop
                playsInline
              />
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
function Thumb({ item, sizes }: { item: GalleryItem; sizes: string }) {
  const url = item.url;
  if (!isVideo(item)) return <StoreImage src={url} alt="" fill className="img-fashion" sizes={sizes} />;
  const length = videoLength(item.durationMs);
  return (
    <>
      {item.posterUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- poster comes from the image proxy
        <img src={item.posterUrl} alt="" className="absolute inset-0 h-full w-full object-cover" loading="lazy" />
      ) : (
        <video src={`${url}#t=0.1`} className="absolute inset-0 h-full w-full object-cover" muted playsInline preload="metadata" />
      )}
      <span className="absolute inset-0 grid place-items-center bg-charcoal/20">
        <span className="grid h-7 w-7 place-items-center rounded-full bg-ivory/95 text-charcoal shadow-sm">
          <Play className="h-3.5 w-3.5 translate-x-px fill-current" aria-hidden />
        </span>
      </span>
      {length ? (
        <span className="absolute bottom-1 right-1 rounded bg-charcoal/75 px-1 text-[10px] font-medium tabular-nums leading-4 text-ivory">
          {length}
        </span>
      ) : null}
    </>
  );
}
