"use client";

import Link from "next/link";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { Fragment, useEffect, useRef, useState, type CSSProperties } from "react";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import { ArtImage } from "@/components/home/ArtImage";
import { focusPositions, type HeroSlide } from "@/components/home/hero-slides";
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
  const boxRef = useRef<HTMLDivElement>(null);

  const playing = !paused && !reduce && count > 1;

  // On laptops the banner ends a little above the bottom of the screen, so it needs the real
  // height of the offer strip and header above it (the menu can wrap onto a second line). Only a
  // banner at the top of the page measures; one further down keeps the 128px default.
  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const measure = () => {
      const top = Math.round(box.getBoundingClientRect().top + window.scrollY);
      if (top < window.innerHeight / 2) box.style.setProperty("--hero-top", `${top}px`);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(document.body);
    return () => observer.disconnect();
  }, [count]);

  useEffect(() => {
    if (!playing || held) return;
    const timer = window.setTimeout(() => setIndex((i) => (i + 1) % count), INTERVAL_MS);
    return () => window.clearTimeout(timer);
  }, [playing, held, index, count]);

  if (count === 0) return null;
  const go = (next: number) => setIndex((next + count) % count);
  const allMobile = slides.every((s) => s.image.mobile);
  const ratioOf = (img: { width: number | null; height: number | null } | null) =>
    img?.width && img?.height ? img.width / img.height : 16 / 9;
  const clamp = (n: number, min: number, max: number) => Math.min(Math.max(n, min), max);
  const first = slides[0].image;
  const boxRatio = {
    "--hero-r-d": clamp(ratioOf(first.desktop), 1.2, 3.2).toFixed(4),
    "--hero-r-m": clamp(ratioOf(allMobile ? first.mobile : first.desktop), 0.56, allMobile ? 2 : 16 / 9).toFixed(4),
  } as CSSProperties;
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
        className="relative w-full bg-sand aspect-(--hero-r-m) md:aspect-(--hero-r-d) md:max-h-[calc(100svh_-_90px)] lg:aspect-auto lg:h-[clamp(360px,calc(100svh_-_var(--hero-top,128px)_-_24px),62.5vw)] lg:max-h-none"
        ref={boxRef}
        style={boxRatio}
        aria-live={playing && !held ? "off" : "polite"}
      >
        {slides.map((slide, i) => {
          if (i > 0 && !hydrated) return null;
          const active = i === index;
          const light = slide.textTone === "light";
          const centered = slide.align === "center";
          const Heading = pageHeading && i === 0 ? "h1" : "h2";
          const hasText = Boolean(slide.heading || slide.subheading || slide.eyebrow || slide.cta);
          const intro = i === 0;
          const fx = focusPositions(slide.focus);
          const shown = allMobile ? slide.image : { desktop: slide.image.desktop, mobile: null };
          const fit = { "--fx-m": fx.mobile, "--fx-d": fx.desktop } as CSSProperties;

          return (
            <div
              key={`${slide.heading}-${i}`}
              role="group"
              aria-roledescription="slide"
              aria-label={`${i + 1} of ${count}`}
              inert={!active}
              className={cn("absolute inset-0 overflow-hidden transition-opacity ease-in-out", FADE, active ? "z-10 opacity-100" : "opacity-0")}
            >
              <div className="absolute inset-0" style={fit}>
                <ArtImage
                  image={shown}
                  alt={slide.image.desktop.alt || slide.heading}
                  eager={i === 0}
                  quality={85}
                  className="object-cover object-[var(--fx-m)] md:object-[var(--fx-d)]"
                />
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
            <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 z-[15] h-24 bg-linear-to-b from-transparent to-black/25 md:h-28" />
            <div className="intro-controls absolute inset-x-0 bottom-4 z-20 md:bottom-7">
              <div className="container-premium grid grid-cols-[1fr_auto_1fr] items-center gap-4 text-ivory">
                <span aria-hidden />
                <div className="flex items-center gap-3 md:gap-4">
                  <button
                    type="button"
                    aria-label="Previous slide"
                    onClick={() => go(index - 1)}
                    className="hidden h-10 w-10 place-items-center rounded-full border border-ivory/40 transition-colors hover:border-ivory hover:bg-ivory hover:text-charcoal md:grid"
                  >
                    <ChevronLeft className="h-4 w-4" strokeWidth={1.4} />
                  </button>
                  <div className="flex items-center gap-2 md:gap-3">
                    {slides.map((slide, i) => (
                      <button
                        key={`${slide.heading}-${i}`}
                        type="button"
                        aria-label={`Go to slide ${i + 1}`}
                        aria-current={i === index}
                        onClick={() => go(i)}
                        className="group/dot py-3"
                      >
                        <span className="relative block h-[2px] w-7 overflow-hidden rounded-full bg-ivory/35 transition-colors group-hover/dot:bg-ivory/60 md:w-12">
                          {i === index &&
                            (playing && !held ? (
                              <span
                                key={`${index}-${held}`}
                                className="hero-progress absolute inset-0 origin-left bg-ivory"
                                style={{ animationDuration: `${INTERVAL_MS}ms` }}
                              />
                            ) : (
                              <span className="absolute inset-0 bg-ivory" />
                            ))}
                        </span>
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    aria-label="Next slide"
                    onClick={() => go(index + 1)}
                    className="hidden h-10 w-10 place-items-center rounded-full border border-ivory/40 transition-colors hover:border-ivory hover:bg-ivory hover:text-charcoal md:grid"
                  >
                    <ChevronRight className="h-4 w-4" strokeWidth={1.4} />
                  </button>
                  <button
                    type="button"
                    aria-label={paused ? "Play slideshow" : "Pause slideshow"}
                    aria-pressed={paused}
                    onClick={() => setPaused((p) => !p)}
                    disabled={Boolean(reduce)}
                    className="grid h-8 w-8 place-items-center rounded-full border border-ivory/40 transition-colors hover:border-ivory hover:bg-ivory hover:text-charcoal disabled:hidden md:h-10 md:w-10"
                  >
                    {paused ? (
                      <Play className="h-3 w-3 fill-current" />
                    ) : (
                      <Pause className="h-3 w-3 fill-current" />
                    )}
                  </button>
                </div>
                <span aria-hidden />
              </div>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
