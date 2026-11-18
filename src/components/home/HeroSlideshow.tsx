"use client";

import Link from "next/link";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { Fragment, useEffect, useRef, useState, type CSSProperties } from "react";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import { ArtImage } from "@/components/home/ArtImage";
import type { HeroSlide } from "@/components/home/hero-slides";
import { useHydrated } from "@/lib/use-hydrated";
import { cn } from "@/lib/utils";

const INTERVAL_MS = 6500;
const FADE = "duration-[900ms]";

/**
 * The heading's words, each rising out of its own clipped line (opening animation, see
 * "OPENING ANIMATION" in globals.css). The text content stays the plain heading.
 */
function IntroWords({ text }: { text: string }) {
  return text
    .split(/\s+/)
    .filter(Boolean)
    .map((word, n) => (
      <Fragment key={n}>
        {n > 0 && " "}
        <span className="intro-line">
          <span className="intro-word" style={{ "--i": n } as CSSProperties}>
            {word}
          </span>
        </span>
      </Fragment>
    ));
}

/**
 * Full-width hero slideshow: one photo at a time (separate desktop and mobile crops), minimal
 * copy, a link to the slide's collection, arrows, dots and a pause/play button. Autoplay stays
 * off for visitors who prefer reduced motion, pauses while the pointer or keyboard focus is
 * inside, and can be paused for good. Only the first photo is loaded eagerly (it is the LCP
 * image); the others mount after hydration so they never compete with it.
 *
 * The first slide has an entrance when the page loads (photo settles, heading words rise, the CTA
 * underline draws, controls fade in last), timed after the intro curtain; see "OPENING ANIMATION"
 * in globals.css. It is CSS only and the photo is never transparent, so it does not delay LCP.
 */
export function HeroSlideshow({ slides, pageHeading = false }: { slides: HeroSlide[]; pageHeading?: boolean }) {
  const count = slides.length;
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [held, setHeld] = useState(false);
  const reduce = useReducedMotion();
  const hydrated = useHydrated();
  const swipe = useRef<number | null>(null);

  const playing = !paused && !reduce && count > 1;

  useEffect(() => {
    if (!playing || held) return;
    const timer = window.setTimeout(() => setIndex((i) => (i + 1) % count), INTERVAL_MS);
    return () => window.clearTimeout(timer);
  }, [playing, held, index, count]);

  if (count === 0) return null;
  const go = (next: number) => setIndex((next + count) % count);
  // Desktop frame follows the photos' own shape (Studio hero photos are about 16:9), so nothing
  // is cut off; it only gets shorter when the screen is too short to show it whole.
  const first = slides[0].image.desktop;
  const ratio =
    first.width && first.height ? Math.min(Math.max(first.width / first.height, 1.5), 2.4) : 16 / 9;

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Featured collections"
      className="relative w-full overflow-hidden bg-sand"
      onPointerEnter={(e) => e.pointerType === "mouse" && setHeld(true)}
      onPointerLeave={(e) => e.pointerType === "mouse" && setHeld(false)}
      onFocusCapture={() => setHeld(true)}
      onBlurCapture={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setHeld(false);
      }}
      onTouchStart={(e) => {
        swipe.current = e.touches[0]?.clientX ?? null;
      }}
      onTouchEnd={(e) => {
        const start = swipe.current;
        swipe.current = null;
        if (start === null || count < 2) return;
        const dx = (e.changedTouches[0]?.clientX ?? start) - start;
        if (Math.abs(dx) > 48) go(index + (dx < 0 ? 1 : -1));
      }}
    >
      <div
        className={cn(
          "relative w-full md:aspect-(--hero-ratio) md:max-h-[max(26rem,calc(100svh-10rem))]",
          // Phones: a tall 4:5 frame (capped to the screen) so the model stays large.
          "aspect-[4/5] max-h-[calc(100svh-7rem)]"
        )}
        style={{ "--hero-ratio": ratio.toFixed(3) } as React.CSSProperties}
        aria-live={playing && !held ? "off" : "polite"}
      >
        {slides.map((slide, i) => {
          if (i > 0 && !hydrated) return null;
          const active = i === index;
          const light = slide.textTone === "light";
          const centered = slide.align === "center";
          const Heading = pageHeading && i === 0 ? "h1" : "h2";
          const hasText = Boolean(slide.heading || slide.subheading || slide.eyebrow || slide.cta);
          // Only the first slide has the opening entrance. Its Ken Burns zoom starts once the page
          // is interactive, so the entrance and the slow zoom never start from two different sizes.
          const intro = i === 0;
          const zoom = active && (!intro || hydrated);

          return (
            <div
              key={`${slide.heading}-${i}`}
              role="group"
              aria-roledescription="slide"
              aria-label={`${i + 1} of ${count}`}
              inert={!active}
              className={cn("absolute inset-0 transition-opacity ease-in-out", FADE, active ? "z-10 opacity-100" : "opacity-0")}
            >
              {/* A very slow zoom (Ken Burns); it resets only after the slide has faded out. */}
              <div
                className={cn(
                  "absolute inset-0 origin-top",
                  !reduce &&
                    (zoom
                      ? "scale-[1.06] transition-transform duration-[9000ms] ease-linear"
                      : "transition-transform duration-0 delay-[1000ms]")
                )}
              >
                <div className={cn("absolute inset-0", intro && "intro-image")}>
                  <ArtImage
                    image={slide.image}
                    alt={slide.image.desktop.alt || slide.heading}
                    eager={i === 0}
                    // Anchored to the top: when the frame must crop, faces stay in and only the hem goes.
                    className="object-cover object-top"
                  />
                </div>
              </div>

              {hasText && (
                <>
                  <div
                    aria-hidden
                    className={cn(
                      "absolute inset-0",
                      light
                        ? centered
                          ? "bg-linear-to-t from-wine-deep/55 via-wine-deep/20 to-wine-deep/10"
                          : "bg-linear-to-t from-wine-deep/60 via-wine-deep/10 to-transparent md:bg-linear-to-r md:from-wine-deep/55 md:via-wine-deep/15 md:to-transparent"
                        : centered
                          ? "bg-linear-to-t from-ivory/80 via-ivory/40 to-ivory/10"
                          : "bg-linear-to-t from-ivory/85 via-ivory/30 to-transparent md:bg-linear-to-r md:from-ivory/80 md:via-ivory/30 md:to-transparent"
                    )}
                  />
                  <div className="absolute inset-0">
                    <div
                      className={cn(
                        "container-premium flex h-full items-end pb-16 md:items-center md:pb-0",
                        centered ? "justify-center text-center" : "justify-start text-left"
                      )}
                    >
                      <div
                        className={cn(
                          "max-w-[34rem] transition-all duration-700 ease-out",
                          active ? "translate-y-0 opacity-100 delay-300" : "translate-y-3 opacity-0",
                          light ? "text-ivory" : "text-charcoal"
                        )}
                      >
                        {slide.eyebrow && (
                          <p
                            className={cn(
                              "label-caps mb-3 text-[11px] md:text-[12px]",
                              light ? "text-ivory/90" : "text-terracotta",
                              intro && "intro-eyebrow"
                            )}
                          >
                            {slide.eyebrow}
                          </p>
                        )}
                        {slide.heading && (
                          <Heading className="text-balance font-serif text-[28px] font-normal leading-[1.15] tracking-[0.02em] md:text-[44px] lg:text-[52px]">
                            {intro ? <IntroWords text={slide.heading} /> : slide.heading}
                          </Heading>
                        )}
                        {slide.subheading && (
                          <p className={cn("mt-3 max-w-md text-[13px] leading-relaxed opacity-90 md:text-[15px]", intro && "intro-sub")}>
                            {slide.subheading}
                          </p>
                        )}
                        {slide.cta && (
                          <span
                            className={cn(
                              "label-caps mt-6 inline-block border-b border-current pb-1 text-[12px] md:text-[13px]",
                              intro && "intro-cta"
                            )}
                          >
                            {slide.cta.label}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </>
              )}
              {slide.cta && (
                <Link
                  href={slide.cta.href}
                  aria-label={slide.heading ? `${slide.cta.label}: ${slide.heading}` : slide.cta.label}
                  className="absolute inset-0 z-10"
                />
              )}
            </div>
          );
        })}

        {count > 1 && (
          <>
            <div className="intro-controls absolute inset-x-0 bottom-4 z-20 flex justify-center md:bottom-6">
              <div className="flex items-center gap-3 rounded-full bg-wine-deep/35 py-1 pl-1.5 pr-3 backdrop-blur-sm md:pr-1.5">
              <button
                type="button"
                aria-label="Previous slide"
                onClick={() => go(index - 1)}
                className="hidden h-7 w-7 place-items-center rounded-full text-ivory transition-colors hover:bg-ivory hover:text-charcoal md:grid"
              >
                <ChevronLeft className="h-4 w-4" strokeWidth={1.6} />
              </button>
              <button
                type="button"
                aria-label={paused ? "Play slideshow" : "Pause slideshow"}
                aria-pressed={paused}
                onClick={() => setPaused((p) => !p)}
                disabled={Boolean(reduce)}
                className="grid h-6 w-6 place-items-center rounded-full text-ivory transition-colors hover:bg-ivory hover:text-charcoal disabled:hidden"
              >
                {paused ? <Play className="h-3 w-3 fill-current" /> : <Pause className="h-3 w-3 fill-current" />}
              </button>
              <div className="flex items-center gap-1">
                {slides.map((slide, i) => (
                  <button
                    key={`${slide.heading}-${i}`}
                    type="button"
                    aria-label={`Go to slide ${i + 1}`}
                    aria-current={i === index}
                    onClick={() => go(i)}
                    className="grid h-6 w-5 place-items-center"
                  >
                    <span
                      className={cn(
                        "block h-[7px] rounded-full bg-ivory transition-all duration-300",
                        i === index ? "w-[22px] opacity-100" : "w-[7px] opacity-60"
                      )}
                    />
                  </button>
                ))}
              </div>
              <button
                type="button"
                aria-label="Next slide"
                onClick={() => go(index + 1)}
                className="hidden h-7 w-7 place-items-center rounded-full text-ivory transition-colors hover:bg-ivory hover:text-charcoal md:grid"
              >
                <ChevronRight className="h-4 w-4" strokeWidth={1.6} />
              </button>
              </div>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
