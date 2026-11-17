"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

/** Breathing room kept under the last visible edge when a column is taller than the window. */
const BOTTOM_GAP = 16;

/**
 * One column of the product page (photos or buying panel). From `lg` up it sticks while the taller
 * column beside it scrolls past, so whichever of the two is shorter stays in view (the taller one
 * is as tall as the row and never moves).
 *
 * `offset` is where it sticks, in px from the top of the window (below the sticky header). A column
 * taller than the window would hide its lower part for as long as it sticks, so its top moves up
 * until its bottom edge sits at the bottom of the window instead: scroll through it, then it pins.
 * `minTop` stops that from pushing a column under the header (used for the photos, which may lose a
 * few px at the bottom instead).
 */
export function StickyColumn({
  children,
  offset,
  minTop,
  className,
}: {
  children: React.ReactNode;
  offset: number;
  minTop?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => {
      const room = window.innerHeight - el.offsetHeight - BOTTOM_GAP;
      el.style.top = `${Math.max(Math.min(offset, room), minTop ?? -1e6)}px`;
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(el);
    window.addEventListener("resize", fit);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", fit);
    };
  }, [offset, minTop]);

  return (
    <div ref={ref} style={{ top: offset }} className={cn("min-w-0 lg:sticky lg:self-start", className)}>
      {children}
    </div>
  );
}
