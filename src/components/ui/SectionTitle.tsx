"use client";

import { Fragment, type CSSProperties } from "react";
import { ScrollIn } from "@/components/motion/ScrollIn";
import { cn } from "@/lib/utils";

/**
 * A hairline ending in a tiny antique-gold booti; mirrored on the other side of the title. When the
 * title scrolls in, the booti appears and the hairline draws outwards, away from the title.
 */
function Ornament({ flip = false, light = false }: { flip?: boolean; light?: boolean }) {
  return (
    <span aria-hidden className={cn("hidden items-center gap-2 sm:flex", flip && "flex-row-reverse")}>
      <span className={cn("sa-line h-px w-8 md:w-14", flip ? "sa-line--right" : "sa-line--left", light ? "bg-gold/70" : "bg-gold/60")} />
      <svg viewBox="0 0 12 12" className={cn("sa-dot h-2.5 w-2.5", light ? "text-gold" : "text-gold/90")}>
        <g fill="currentColor">
          <circle cx="6" cy="2.6" r="1.7" />
          <circle cx="9.3" cy="5" r="1.7" />
          <circle cx="8" cy="8.9" r="1.7" />
          <circle cx="4" cy="8.9" r="1.7" />
          <circle cx="2.7" cy="5" r="1.7" />
        </g>
      </svg>
    </span>
  );
}

/**
 * The title's words, each in its own clipped line so it can rise into place one after another
 * (see "SCROLL ANIMATIONS" in globals.css). Real spaces stay between the words, so the text reads,
 * wraps and is announced exactly as before; the clipping only exists while the animation is on.
 */
function Words({ text }: { text: string }) {
  return (
    <>
      {text
        .split(/\s+/)
        .filter(Boolean)
        .map((word, i) => (
          <Fragment key={i}>
            {i > 0 && " "}
            <span className="sa-word">
              <span style={{ "--sa-w": i } as CSSProperties}>{word}</span>
            </span>
          </Fragment>
        ))}
    </>
  );
}

/**
 * Section heading in the quiet reference style: a small uppercase serif title (18 to 22px),
 * centred between two gold hairline ornaments, with an optional tracked kicker above it.
 * Left-aligned: kicker + title with an optional action on the right.
 */
export function SectionTitle({
  kicker,
  title,
  action,
  center = false,
  tone = "dark",
  className,
}: {
  kicker?: string;
  title: string;
  action?: React.ReactNode;
  center?: boolean;
  /** "light" = ivory text, for dark bands. */
  tone?: "dark" | "light";
  className?: string;
}) {
  const light = tone === "light";
  const heading = cn(
    "font-serif text-[18px] font-normal uppercase leading-snug tracking-[0.14em] md:text-[22px]",
    light ? "text-ivory" : "text-charcoal"
  );

  if (center) {
    return (
      <ScrollIn className={cn("flex flex-col items-center text-center", className)}>
        {kicker && (
          <p className={cn("label-caps sa-fade mb-3 text-[11px]", light ? "text-gold" : "text-terracotta")}>{kicker}</p>
        )}
        <div className="flex items-center justify-center gap-5">
          <Ornament light={light} />
          <h2 className={heading}>
            <Words text={title} />
          </h2>
          <Ornament flip light={light} />
        </div>
        {action && <div className="sa-fade mt-4">{action}</div>}
      </ScrollIn>
    );
  }

  return (
    <ScrollIn className={cn("flex flex-wrap items-end justify-between gap-4", className)}>
      <div>
        {kicker && <p className={cn("kicker sa-fade", light && "!text-gold")}>{kicker}</p>}
        <h2 className={cn(heading, kicker && "mt-3")}>
          <Words text={title} />
        </h2>
      </div>
      {action}
    </ScrollIn>
  );
}
