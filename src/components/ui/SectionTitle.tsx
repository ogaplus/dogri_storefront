"use client";

import { Reveal } from "@/components/motion/Motion";
import { cn } from "@/lib/utils";

/** A hairline ending in a tiny antique-gold booti; mirrored on the other side of the title. */
function Ornament({ flip = false, light = false }: { flip?: boolean; light?: boolean }) {
  return (
    <span aria-hidden className={cn("hidden items-center gap-2 sm:flex", flip && "flex-row-reverse")}>
      <span className={cn("h-px w-8 md:w-14", light ? "bg-gold/70" : "bg-gold/60")} />
      <svg viewBox="0 0 12 12" className={cn("h-2.5 w-2.5", light ? "text-gold" : "text-gold/90")}>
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
      <Reveal className={cn("flex flex-col items-center text-center", className)}>
        {kicker && (
          <p className={cn("label-caps mb-3 text-[11px]", light ? "text-gold" : "text-terracotta")}>{kicker}</p>
        )}
        <div className="flex items-center justify-center gap-5">
          <Ornament light={light} />
          <h2 className={heading}>{title}</h2>
          <Ornament flip light={light} />
        </div>
        {action && <div className="mt-4">{action}</div>}
      </Reveal>
    );
  }

  return (
    <div className={cn("flex flex-wrap items-end justify-between gap-4", className)}>
      <Reveal>
        {kicker && <p className={cn("kicker", light && "!text-gold")}>{kicker}</p>}
        <h2 className={cn(heading, kicker && "mt-3")}>{title}</h2>
      </Reveal>
      {action}
    </div>
  );
}
