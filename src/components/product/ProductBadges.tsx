import { Crown, Scissors, Sparkle, Truck } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Product card tags, Template 2 look: small square labels flush with the photo corner, in dusty
 * tones, each with a quiet animation (see .badge-* in globals.css). Sold out stays still on purpose.
 */

/** Same handle → same delay on server and client, so a grid of cards never gleams in sync. */
export function badgeDelay(handle: string): string {
  let hash = 0;
  for (let i = 0; i < handle.length; i++) hash = (hash * 31 + handle.charCodeAt(i)) >>> 0;
  return `${(hash % 2600) / 1000}s`;
}

const TAG =
  "badge-pop inline-flex items-center gap-1 px-[7px] py-1.5 pr-[6px] text-[8.5px] font-bold uppercase leading-none tracking-[0.14em] shadow-[0_2px_8px_-3px] shadow-wine/40";

function Tag({ className, children, still = false }: { className: string; children: React.ReactNode; still?: boolean }) {
  return <span className={cn(TAG, !still && "badge-fx", className)}>{children}</span>;
}

const STUDIO_BADGES: Record<string, (key: string) => React.ReactNode> = {
  new: (key) => (
    <Tag
      key={key}
      className="rounded-br-[10px] bg-linear-to-br from-terracotta to-terracotta-dark py-[7px] pl-2 pr-2.5 text-ivory ring-1 ring-inset ring-gold/40"
    >
      <Sparkle className="badge-twinkle h-3 w-3 fill-gold text-gold" strokeWidth={0} aria-hidden />
      New
    </Tag>
  ),
  bestseller: (key) => (
    <Tag key={key} className="bg-linear-to-r from-wine via-terracotta to-wine text-ivory">
      <Crown className="badge-pulse h-2.5 w-2.5 fill-gold text-gold" strokeWidth={1.5} aria-hidden />
      Bestseller
    </Tag>
  ),
  limited: (key) => (
    <Tag key={key} className="gap-1.5 bg-charcoal text-ivory">
      <span className="badge-ping text-rose" aria-hidden />
      Limited
    </Tag>
  ),
  handcrafted: (key) => (
    <Tag key={key} className="bg-sand text-charcoal ring-1 ring-gold/40">
      <Scissors className="badge-pulse h-2.5 w-2.5 text-gold" strokeWidth={2} aria-hidden />
      Handcrafted
    </Tag>
  ),
};

export function ProductBadges({
  handle,
  badges,
  discount,
  soldOut,
  readyToShip = false,
}: {
  handle: string;
  badges: string[];
  discount: number;
  soldOut: boolean;
  readyToShip?: boolean;
}) {
  if (badges.length === 0 && discount <= 0 && !soldOut && !readyToShip) return null;
  return (
    <div
      className="absolute left-0 top-0 z-10 flex flex-col items-start gap-px"
      style={{ "--badge-delay": badgeDelay(handle) } as React.CSSProperties}
    >
      {badges.map((badge) =>
        STUDIO_BADGES[badge] ? (
          STUDIO_BADGES[badge](badge)
        ) : (
          <Tag key={badge} className="bg-beige text-charcoal">
            {badge}
          </Tag>
        )
      )}
      {readyToShip && !soldOut && (
        <Tag className="bg-success text-ivory">
          <Truck className="badge-bob h-2.5 w-2.5" strokeWidth={2} aria-hidden />
          Ready to ship
        </Tag>
      )}
      {discount > 0 && !soldOut && <Tag className="bg-terracotta text-ivory">-{discount}%</Tag>}
      {soldOut && (
        <Tag still className="bg-charcoal/85 text-ivory">
          Sold out
        </Tag>
      )}
    </div>
  );
}
