"use client";

import { useEffect, useRef, useState, type CSSProperties, type HTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Reveal a little before the element is fully on screen, so it is already moving as it arrives. */
const MARGIN = "0px 0px -9% 0px";

/**
 * The opening curtain (first visit only) covers whatever is on screen at load, so a reveal that
 * played under it would never be seen. Hold such reveals until the curtain has lifted (it is on
 * screen for about 1.8s; the limit keeps this from ever waiting longer). On later visits and with
 * "reduce motion" the curtain element is still in the page but hidden, which does not count.
 */
function curtainShowing(): boolean {
  const el = document.querySelector(".intro-curtain");
  if (!el) return false;
  const style = getComputedStyle(el);
  return style.display !== "none" && style.visibility !== "hidden";
}

function afterCurtain(run: () => void) {
  if (!curtainShowing()) return run();
  const started = performance.now();
  const check = () => {
    if (!curtainShowing() || performance.now() - started > 2200) run();
    else window.setTimeout(check, 80);
  };
  window.setTimeout(check, 80);
}

interface Pool {
  io: IntersectionObserver;
  callbacks: Map<Element, () => void>;
}
const pools = new Map<string, Pool>();

/**
 * Calls `onIn` once, the first time `el` nears the screen, then stops watching it. One shared
 * observer per margin serves the whole page. An element that is already above the screen when
 * first checked (page reloaded part-way down) counts as seen too, so nothing stays hidden up there.
 * Returns the function that stops watching.
 */
export function onScrollIn(el: Element, onIn: () => void, margin: string = MARGIN): () => void {
  if (typeof IntersectionObserver === "undefined") {
    onIn();
    return () => {};
  }
  let pool = pools.get(margin);
  if (!pool) {
    const callbacks = new Map<Element, () => void>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const above = !entry.isIntersecting && entry.boundingClientRect.bottom <= 0;
          if (!entry.isIntersecting && !above) continue;
          const fn = callbacks.get(entry.target);
          if (!fn) continue;
          callbacks.delete(entry.target);
          io.unobserve(entry.target);
          afterCurtain(fn);
        }
      },
      { rootMargin: margin, threshold: 0 }
    );
    pool = { io, callbacks };
    pools.set(margin, pool);
  }
  const { io, callbacks } = pool;
  callbacks.set(el, onIn);
  io.observe(el);
  return () => {
    callbacks.delete(el);
    io.unobserve(el);
  };
}

type Tag = "div" | "span" | "li" | "ul" | "section" | "figure";

/**
 * The trigger for a scroll animation: it gets the class `sa-in` the first time it nears the
 * screen, and the effect classes inside it (`sa-wipe`, `sa-zoom`, `sa-rise`, `sa-fade`, `sa-word`,
 * `sa-line`; see globals.css) play from that moment. It renders exactly the element you ask for, so
 * the layout is unchanged, and until the page's script switches the effects on (see ScrollFx) it
 * is invisible to the user. `delay` (seconds) staggers everything inside it.
 */
export function ScrollIn({
  as = "div",
  className,
  style,
  delay = 0,
  margin,
  children,
  ...rest
}: {
  as?: Tag;
  delay?: number;
  margin?: string;
  children?: ReactNode;
} & Omit<HTMLAttributes<HTMLElement>, "children">) {
  const ref = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || seen) return;
    return onScrollIn(el, () => setSeen(true), margin);
  }, [seen, margin]);

  // Typed as a div: the tag only changes the element, never the props it takes.
  const Tag = as as "div";
  const styled = delay ? ({ ...style, "--sa-delay": `${delay}s` } as CSSProperties) : style;
  return (
    <Tag {...rest} ref={ref} style={styled} className={cn("sa-trigger", seen && "sa-in", className)}>
      {children}
    </Tag>
  );
}
