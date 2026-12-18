"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Pause, Play, Volume2, VolumeX } from "lucide-react";
import { ctaOf } from "@/lib/dogri/links";
import type { VideoSection as VideoSectionData } from "@/lib/dogri/types";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import { cn } from "@/lib/utils";

const clamp = (n: number, min: number, max: number) => Math.min(Math.max(n, min), max);

/**
 * Storefront Studio "Video" section: an edge-to-edge Store video that plays muted on a loop
 * (browsers only autoplay muted video), with optional words and a button on top. It pauses while
 * off screen, never autoplays for "reduce motion" visitors, and has its own pause and sound
 * buttons.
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
  const [natural, setNatural] = useState<number | null>(null);
  // The visitor's own pause wins over scrolling back into view.
  const userPaused = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (el && el.readyState >= 1 && el.videoWidth && el.videoHeight) setNatural(el.videoWidth / el.videoHeight);
  }, []);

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

  const ratio = clamp(natural ?? (video.width && video.height ? video.width / video.height : 16 / 9), 0.5, 3.2);
  const tall = ratio < 1;
  const frame = { "--video-ratio": ratio.toFixed(4) } as CSSProperties;
  const hasWords = Boolean(heading || subheading || cta);
  const label = heading || "Dogri video";

  return (
    <section
      data-tone="ivory"
      aria-label={label}
      style={frame}
      className={cn(
        "relative isolate overflow-hidden bg-charcoal aspect-(--video-ratio)",
        contained ? "mx-auto my-7 w-[calc(100%-2rem)] max-w-6xl md:my-8" : "w-full",
        tall ? "md:max-h-[90svh]" : "md:max-h-[calc(100svh_-_57px)] lg:max-h-[calc(100svh_-_36px)]"
      )}
    >
      <video
        ref={ref}
        poster={poster?.url}
        muted={muted}
        loop
        playsInline
        preload="metadata"
        onLoadedMetadata={(e) => {
          const v = e.currentTarget;
          if (v.videoWidth && v.videoHeight) setNatural(v.videoWidth / v.videoHeight);
        }}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        aria-label={label}
        className={cn("absolute inset-0 -z-10 h-full w-full", tall ? "object-contain" : "object-cover object-top")}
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

      <div className="absolute bottom-4 right-4 z-10 flex gap-2 md:bottom-6 md:left-6 md:right-auto">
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
