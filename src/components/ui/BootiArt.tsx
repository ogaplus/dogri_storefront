import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

const PETALS = [
  [50, 22],
  [76, 38],
  [68, 68],
  [32, 68],
  [24, 38],
] as const;

function Booti({ className, spin = false }: { className?: string; spin?: boolean }) {
  return (
    <svg viewBox="0 0 100 100" aria-hidden className={className}>
      <g className={spin ? "booti-spin" : undefined}>
        {PETALS.map(([cx, cy]) => (
          <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="11" className="fill-terracotta" />
        ))}
      </g>
      <circle cx="50" cy="48" r="9" className={cn("fill-gold", spin && "booti-core")} />
    </svg>
  );
}

/**
 * Illustration for empty screens: an ivory medallion with the slowly turning booti (or a given
 * icon) inside, with two small bootis floating around it. Decorative only.
 */
export function BootiArt({ icon, className }: { icon?: ReactNode; className?: string }) {
  return (
    <div aria-hidden className={cn("relative mx-auto h-36 w-36 shrink-0", className)}>
      <span className="absolute inset-3 rounded-full bg-sand/70" />
      <span className="absolute inset-6 grid place-items-center rounded-full bg-ivory shadow-[0_14px_30px_-18px_rgba(122,26,21,0.55)] ring-1 ring-gold/40 ring-offset-4 ring-offset-sand/70">
        {icon ? <span className="text-terracotta">{icon}</span> : <Booti spin className="h-14 w-14" />}
      </span>
      <Booti className="booti-float absolute -right-1 top-3 h-7 w-7 opacity-80" />
      <Booti className="booti-float booti-float--late absolute -left-2 bottom-5 h-5 w-5 opacity-60" />
      {icon && <Booti spin className="absolute bottom-1 right-5 h-6 w-6 opacity-90" />}
    </div>
  );
}
