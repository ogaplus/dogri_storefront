import Link from "next/link";
import { Minus, Plus, Tag } from "lucide-react";
import type { ReactNode } from "react";
import { BootiArt } from "@/components/ui/BootiArt";
import { isExternalHref } from "@/lib/dogri/links";
import { cn } from "@/lib/utils";

/*
 * Template 2 building blocks for the product and commerce pages (cart, checkout, wishlist,
 * account): calm square controls, tracked Lato labels, Lato headings. Colours come from the
 * theme tokens only (terracotta = brand red, ivory, sand, beige, charcoal, success).
 */

/** Shared shape of every button: square, tracked, small caps. Add the size yourself (`h-12 px-8`). */
export const btnBase =
  "inline-flex items-center justify-center gap-2 text-[11px] font-bold uppercase tracking-[0.18em] transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-40";

/** Solid brand-red button. */
export const btnPrimary = `${btnBase} bg-terracotta text-white hover:bg-terracotta-dark`;

/** Confirmation state of a primary button ("Added"). */
export const btnSuccess = `${btnBase} bg-success text-white`;

/** Hairline button that fills with charcoal on hover. */
export const btnOutline = `${btnBase} border border-charcoal/50 text-charcoal hover:border-charcoal hover:bg-charcoal hover:text-ivory`;

/** Small underlined text action ("Remove", "Edit", "Continue shopping"). */
export const textAction =
  "text-[10.5px] uppercase tracking-[0.18em] underline decoration-charcoal/35 underline-offset-[5px] transition-colors hover:text-terracotta hover:decoration-terracotta";

/**
 * Square option box for a choice on the product page (a size, "With dupatta" / "Without dupatta").
 * Combine `optionBox` with one state: idle, selected or unavailable.
 */
export const optionBox = "border text-[12.5px] transition-colors";
export const optionBoxIdle = "border-border bg-white hover:border-charcoal";
export const optionBoxOn = "border-terracotta bg-terracotta text-white";
export const optionBoxOff = "cursor-not-allowed border-border/70 bg-transparent text-charcoal/35";

/** The small second line of an option box ("Save ₹300"). Add `text-terracotta` while the box is idle. */
export const optionNote = "mt-0.5 text-[10.5px] tracking-[0.02em]";

/** Small tracked caption above an option group ("Kurta (1 Pc.)", "Dupatta"). */
export const optionLabel = "text-[11px] uppercase tracking-[0.2em] text-muted";

/** Text input / select. */
export const fieldInput =
  "w-full border border-border bg-white px-3 py-3 text-base outline-none transition-colors placeholder:text-charcoal/40 focus:border-terracotta md:text-[13px]";

/** Tracked caption above a field. */
export const fieldLabel = "mb-1.5 block text-[10px] uppercase tracking-[0.2em] text-muted";

/** Tracked caption used for small section labels. */
export const eyebrow = "text-[10.5px] uppercase tracking-[0.24em] text-muted";

/** Page title: centred Lato title with an optional tracked sub line (counts, email, ...). */
export function PageHeading({
  title,
  children,
  className,
}: {
  title: string;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <header className={cn("mb-8 text-center md:mb-10", className)}>
      <h1 className="font-serif text-[26px] leading-tight tracking-[0.04em] md:text-[32px]">{title}</h1>
      {children && <div className={cn(eyebrow, "mt-2.5")}>{children}</div>}
    </header>
  );
}

/** Centred section title for rails and lists ("You may also like"). */
export function SectionHeading({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <h2 className={cn("text-center font-serif text-[20px] leading-tight tracking-[0.05em] md:text-[24px]", className)}>
      {children}
    </h2>
  );
}

/**
 * Empty state: the booti illustration (with an optional icon in it), title, one calm line, a
 * single action, and optional extras below (e.g. suggested products).
 */
export function EmptyPanel({
  icon,
  title,
  text,
  href,
  label,
  children,
}: {
  icon?: ReactNode;
  title: string;
  text?: string;
  href: string;
  label: string;
  children?: ReactNode;
}) {
  return (
    <div className="px-4 py-12 md:py-16">
      <div className="flex flex-col items-center text-center">
        <BootiArt icon={icon} className="mb-6" />
        <h2 className="text-[22px] tracking-[0.04em] md:text-[26px]">{title}</h2>
        {text && <p className="mt-3 max-w-md text-[13.5px] leading-relaxed text-muted">{text}</p>}
        <Link href={href} className={cn(btnPrimary, "mt-8 h-11 px-8")}>
          {label}
        </Link>
      </div>
      {children}
    </div>
  );
}

/** Square quantity stepper (bag drawer and bag page). Use it from client components. */
export function QtyStepper({
  value,
  onChange,
  max,
  small = false,
}: {
  value: number;
  onChange: (value: number) => void;
  max: number;
  small?: boolean;
}) {
  const step = "grid h-full w-8 place-items-center transition-colors hover:text-terracotta disabled:opacity-30";
  return (
    <div
      className={cn("inline-flex items-center border border-border bg-white", small ? "h-8" : "h-10")}
      role="group"
      aria-label="Quantity"
    >
      {/* At 1, "−" sends 0: the bag removes the item. */}
      <button type="button" aria-label={value <= 1 ? "Remove from bag" : "Decrease quantity"} className={step} disabled={value < 1} onClick={() => onChange(Math.max(0, value - 1))}>
        <Minus className="h-3 w-3" strokeWidth={1.6} />
      </button>
      <span className="w-7 text-center text-[12.5px] tabular-nums" aria-live="polite">
        {value}
      </span>
      <button type="button" aria-label="Increase quantity" className={step} disabled={value >= max} onClick={() => onChange(Math.min(max, value + 1))}>
        <Plus className="h-3 w-3" strokeWidth={1.6} />
      </button>
    </div>
  );
}

/** One row of the offer strip under a product's price. `href` makes the text a link. */
export interface OfferLine {
  key: string;
  content: ReactNode;
  href?: string | null;
}

/**
 * Quiet tag-icon rows under the price: what the shopper really saves, free shipping, a Studio
 * announcement. Renders nothing when there is nothing to say.
 */
export function OfferStrip({ items, className }: { items: OfferLine[]; className?: string }) {
  if (items.length === 0) return null;
  const linkClass =
    "underline decoration-charcoal/35 underline-offset-[5px] transition-colors hover:text-terracotta hover:decoration-terracotta";
  return (
    <ul className={cn("space-y-2", className)} aria-label="Offers">
      {items.map(({ key, content, href }) => (
        <li key={key} className="flex items-start gap-2.5 text-[12.5px] leading-snug text-charcoal/85">
          <Tag className="mt-[1px] h-3.5 w-3.5 shrink-0 text-terracotta" strokeWidth={1.4} aria-hidden />
          {href && isExternalHref(href) ? (
            <a href={href} target="_blank" rel="noopener noreferrer" className={linkClass}>
              {content}
            </a>
          ) : href ? (
            <Link href={href} className={linkClass}>
              {content}
            </Link>
          ) : (
            <span>{content}</span>
          )}
        </li>
      ))}
    </ul>
  );
}

/** Small tag for a feature that is only a preview ("Demo"): hairline box, tracked caps. */
export const demoTag =
  "border border-charcoal/30 px-1.5 py-[3px] text-[9px] font-bold uppercase leading-none tracking-[0.16em] text-charcoal/70";

/** Square on/off switch (gift wrap in the bag drawer). Give it a label through `aria-labelledby`. */
export function SquareSwitch({
  checked,
  onChange,
  ...aria
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  "aria-labelledby"?: string;
  "aria-describedby"?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative h-[22px] w-10 shrink-0 border transition-colors duration-200",
        checked ? "border-terracotta bg-terracotta" : "border-charcoal/35 bg-white"
      )}
      {...aria}
    >
      <span
        className={cn(
          "absolute top-[3px] h-3 w-3 transition-[left,background-color] duration-200",
          checked ? "left-[23px] bg-white" : "left-[3px] bg-charcoal/45"
        )}
      />
    </button>
  );
}
