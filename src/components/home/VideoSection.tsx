"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Pause, Play, Volume2, VolumeX } from "lucide-react";
import { ctaOf } from "@/lib/dogri/links";
import type { VideoSection as VideoSectionData } from "@/lib/dogri/types";
import { useReducedMotion } from "@/lib/use-reduced-motion";

const clamp = (n: number, min: number, max: number) => Math.min(Math.max(n, min), max);

/**
 * Storefront Studio "Video" section: an edge-to-edge Store video that plays muted on a loop
 * (browsers only autoplay muted video), with optional words and a button on top. It pauses while
 * off screen, never autoplays for "reduce motion" visitors, and has its own pause and sound
 * buttons. The frame follows the video's shape, kept between a tall phone crop and a wide band.
 */
export function VideoSection({ section }: { section: VideoSectionData }) {
  const { video, poster, heading, subheading } = section;
  const autoplay = section.autoplay !== false;
  const contained = section.layout === "contained";
  const cta = ctaOf(section.cta);
  const ref = useRef<HTMLVideoElement>(null);
  const reduce = useReducedMotion();
  const [muted, setMuted] = useState(true);
  const [playing, setPlaying] = useState(false);
  // The visitor's own pause wins over scrolling back into view.
  const userPaused = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (reduce || !autoplay) {
      el.pause();
      return;
    }
    let visible = false;
    const sync = () => {
      if (visible && !document.hidden && !userPaused.current) void el.play().catch(() => {});
      else el.pause();
    };
    const observer = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        sync();
      },
      { threshold: 0.25 }
    );
    observer.observe(el);
    document.addEventListener("visibilitychange", sync);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", sync);
    };
  }, [reduce, autoplay]);

  function togglePlay() {
    const el = ref.current;
    if (!el) return;
    if (el.paused) {
      userPaused.current = false;
      void el.play().catch(() => {});
    } else {
      userPaused.current = true;
      el.pause();
    }
  }

  const ratio = video.width && video.height ? video.width / video.height : 16 / 9;
  const frame = {
    "--video-ratio-mobile": clamp(ratio, 4 / 5, 16 / 9),
    "--video-ratio": clamp(ratio, 1.5, 2.4),
  } as CSSProperties;
  const hasWords = Boolean(heading || subheading || cta);
  const label = heading || "Dogri video";

  return (
    <section
      data-tone="ivory"
      aria-label={label}
      style={frame}
      className={
        contained
          ? "relative isolate mx-auto my-8 w-[calc(100%-2rem)] max-w-6xl overflow-hidden bg-charcoal aspect-(--video-ratio-mobile) md:my-12 md:aspect-(--video-ratio) md:max-h-[min(80svh,760px)]"
          : "relative isolate w-full overflow-hidden bg-charcoal aspect-(--video-ratio-mobile) md:aspect-(--video-ratio) md:max-h-[min(80svh,760px)]"
      }
    >
      <video
        ref={ref}
        poster={poster?.url}
        muted={muted}
        loop
        playsInline
        preload="metadata"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        aria-label={label}
        className="absolute inset-0 -z-10 h-full w-full object-cover"
      >
        <source src={video.url} type={video.mimeType || undefined} />
      </video>

      {hasWords && (
        <>
          <div
            aria-hidden
            className="absolute inset-0 -z-10 bg-linear-to-t from-wine-deep/60 via-wine-deep/15 to-transparent md:bg-linear-to-r md:from-wine-deep/55 md:via-wine-deep/15 md:to-transparent"
          />
          <div className="container-premium flex h-full items-end pb-20 text-ivory md:items-center md:pb-0">
            <div className="max-w-xl">
              {heading && (
                <h2 className="text-balance font-serif text-[26px] font-normal leading-[1.15] tracking-[0.02em] md:text-[40px]">
                  {heading}
                </h2>
              )}
              {subheading && (
                <p className="mt-3 max-w-md text-[13px] leading-relaxed opacity-90 md:text-[15px]">
                  {subheading}
                </p>
              )}
              {cta && (
                <Link
                  href={cta.href}
                  className="label-caps mt-6 inline-block border-b border-current pb-1 text-[12px] md:text-[13px]"
                >
                  {cta.label}
                </Link>
              )}
            </div>
          </div>
        </>
      )}

      <div className="absolute bottom-4 right-4 z-10 flex gap-2 md:bottom-6 md:right-6">
        <button
          type="button"
          onClick={togglePlay}
          aria-label={playing ? "Pause video" : "Play video"}
          className="grid h-10 w-10 place-items-center rounded-full bg-charcoal/70 text-ivory backdrop-blur-sm transition-colors hover:bg-charcoal/85"
        >
          {playing ? (
            <Pause className="h-4 w-4 fill-current" aria-hidden />
          ) : (
            <Play className="h-4 w-4 fill-current" aria-hidden />
          )}
        </button>
        <button
          type="button"
          onClick={() => setMuted((m) => !m)}
          title={muted ? "Tap for sound" : "Sound on"}
          aria-label={muted ? "Turn sound on" : "Turn sound off"}
          aria-pressed={!muted}
          className="grid h-10 w-10 place-items-center rounded-full bg-charcoal/70 text-ivory backdrop-blur-sm transition-colors hover:bg-charcoal/85"
        >
          {muted ? <VolumeX className="h-4 w-4" aria-hidden /> : <Volume2 className="h-4 w-4" aria-hidden />}
        </button>
      </div>
    </section>
  );
}
