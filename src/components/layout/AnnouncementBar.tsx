"use client";

import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useState } from "react";
import { SocialIcon } from "@/components/ui/SocialIcon";
import { BRAND } from "@/lib/constants";

export interface Announcement {
  text: string;
  href: string | null;
  /** Label of the banner's call to action (from Storefront Studio). */
  ctaLabel?: string | null;
}

/**
 * Thin brand-red strip above the header: one message at a time (rotates every 5s, pauses on
 * hover / focus, arrows to step), with the banner's link as a small tracked "Shop now".
 * Scrolls away with the page; the header below it is the sticky part.
 */
export function AnnouncementBar({ items }: { items: Announcement[] }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const count = items.length;

  useEffect(() => {
    if (count < 2 || paused) return;
    const id = setInterval(() => setIndex((prev) => (prev + 1) % count), 5000);
    return () => clearInterval(id);
  }, [count, paused]);

  const current = count > 0 ? index % count : 0;
  const item = items[current];
  if (!item && BRAND.socials.length === 0) return null;

  const step = (delta: number) => setIndex((current + delta + count) % count);
  const arrow =
    "grid h-6 w-6 shrink-0 place-items-center text-ivory/70 transition-colors hover:text-ivory";

  return (
    <div
      role="region"
      aria-label="Announcements"
      className="relative bg-wine text-ivory"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div className="container-premium relative flex min-h-7 items-center justify-center gap-2 py-0.5">
        {BRAND.socials.length > 0 && (
          <div className="absolute left-8 top-1/2 hidden -translate-y-1/2 items-center gap-3 xl:flex">
            {BRAND.socials.map((s) => (
              <a
                key={s.href}
                href={s.href}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 text-ivory transition-opacity hover:opacity-80"
              >
                <SocialIcon name={s.label} className="h-4 w-4" />
                <span className="text-[11px] font-semibold uppercase tracking-[0.18em]">{s.name}</span>
                <span className="sr-only"> on {s.label}</span>
              </a>
            ))}
          </div>
        )}

        {count > 1 && (
          <button type="button" aria-label="Previous announcement" onClick={() => step(-1)} className={arrow}>
            <ChevronLeft className="h-3.5 w-3.5" strokeWidth={1.5} />
          </button>
        )}

        {item && (
          <p
            key={current}
            className="animate-fade-in text-center text-[10.5px] uppercase leading-snug tracking-[0.18em] sm:text-[11px] sm:tracking-[0.2em]"
          >
            <span>{item.text}</span>
            {item.href && (
              <>
                <span aria-hidden className="mx-2.5 text-ivory/35 sm:mx-3">
                  |
                </span>
                <Link
                  href={item.href}
                  className="whitespace-nowrap font-bold underline decoration-ivory/40 underline-offset-[5px] transition-colors hover:decoration-ivory"
                >
                  {item.ctaLabel || "Shop now"}
                </Link>
              </>
            )}
          </p>
        )}

        {count > 1 && (
          <button type="button" aria-label="Next announcement" onClick={() => step(1)} className={arrow}>
            <ChevronRight className="h-3.5 w-3.5" strokeWidth={1.5} />
          </button>
        )}
      </div>
    </div>
  );
}
