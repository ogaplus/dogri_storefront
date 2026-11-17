"use client";

import Link from "next/link";
import { Check, CircleAlert, Heart, MapPin, MessageCircle, Minus, Plus, RotateCcw, ShieldCheck, Truck } from "lucide-react";
import { Suspense, useEffect, useId, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  btnOutline,
  btnPrimary,
  btnSuccess,
  fieldLabel,
  OfferStrip,
  optionBox,
  optionBoxIdle,
  optionBoxOff,
  optionBoxOn,
  optionLabel,
  optionNote,
  textAction,
  type OfferLine,
} from "@/components/commerce/ui";
import { BodyPortal } from "@/components/product/BodyPortal";
import { SizeGuideContent } from "@/components/product/SizeGuide";
import { useWhatsappHelpHref } from "@/components/product/whatsapp";
import { Modal } from "@/components/ui/Modal";
import { BRAND } from "@/lib/constants";
import { attributeKey, attributeLabel, categoryLabel } from "@/lib/dogri/listing";
import {
  DELIVERY_PROMISE,
  categoryInfo,
  isCompleteSet,
  includedPieces,
  isSetPreview,
  setKey,
  setLabel,
  pieceAddOn,
  setPrice,
  sizeSlots,
  type SetChoice,
} from "@/lib/set-options";
import { colourFamily, COLOUR_FAMILIES } from "@/lib/dogri/colour";
import { flyToBag } from "@/lib/fly-to-bag";
import type { AvailabilityResult } from "@/lib/dogri/types";
import { cn, discountPercent, formatPrice } from "@/lib/utils";
import { MAX_QUANTITY, cartItemId, useCartStore } from "@/store/cart-store";
import { useIsWishlisted, useWishlistStore } from "@/store/wishlist-store";
import { useUIStore } from "@/store/ui-store";
import type { ProductDetail, ProductOption, SizeCode } from "@/types";

/** One accordion row: tracked caps title with a plus / minus, content grows smoothly. */
function Disclosure({
  title,
  defaultOpen = false,
  children,
}: {
  title: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-b border-border">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-4 py-4 text-left"
      >
        <span className="text-[11px] uppercase tracking-[0.3em]">{title}</span>
        {open ? <Minus className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} /> : <Plus className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />}
      </button>
      <div
        className={cn(
          "grid transition-[grid-template-rows] duration-300 ease-out",
          open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
        )}
        aria-hidden={!open}
        inert={!open}
      >
        <div className="overflow-hidden">
          <div className="pb-5 text-[13px] leading-relaxed text-charcoal/80">{children}</div>
        </div>
      </div>
    </div>
  );
}

/**
 * Reads `?preview=sets` (development builds only, see isSetPreview). It lives in its own Suspense
 * boundary so only this empty component waits for the URL: the product page itself stays static,
 * and the first client render matches the server HTML.
 */
function PreviewParam({ onChange }: { onChange: (param: string | null) => void }) {
  const param = useSearchParams().get("preview");
  useEffect(() => {
    onChange(param);
  }, [param, onChange]);
  return null;
}

/** A live Storefront Studio announcement, shown as a row of the offer strip. */
export interface ProductOffer {
  text: string;
  href: string | null;
}

/** Page of the returns policy (a standard page in Storefront Studio). */
const RETURNS_PAGE_HREF = "/pages/returns-exchanges";

export function ProductDetailsClient({
  product,
  shippingPageHref,
  offers,
}: {
  product: ProductDetail;
  /** Link to the shipping policy page, when Storefront Studio has one. */
  shippingPageHref: string | null;
  /** Announcement banners from Storefront Studio (at most two are shown). */
  offers: ProductOffer[];
}) {
  const [options, setOptions] = useState<ProductOption[]>(product.options);
  // A product sold in one size only needs no choice.
  const [size, setSize] = useState<SizeCode | null>(() => {
    const available = product.options.filter((o) => o.availability === "In Stock");
    return product.options.length === 1 && available.length === 1 ? available[0].code : null;
  });
  const [notice, setNotice] = useState<string | null>(null);
  const sizeRef = useRef<HTMLDivElement>(null);
  const [qty, setQty] = useState(1);
  const [sizeError, setSizeError] = useState(false);
  // Bumped on every "add" without a size, so the shake replays each time.
  const [nudge, setNudge] = useState(0);
  const [guideOpen, setGuideOpen] = useState(false);
  const [added, setAdded] = useState(false);
  // Set options (other combinations, sizes 3XL-5XL): shown and selectable. Other combinations go in
  // the bag as demo lines; only the complete suit can be ordered until the Store API sells the rest.
  const [previewParam, setPreviewParam] = useState<string | null>(null);
  const preview = isSetPreview(previewParam);
  const [choice, setChoice] = useState<SetChoice>({});
  const uid = useId();
  const whatsappHref = useWhatsappHelpHref(product.title, product.handle);
  const router = useRouter();
  const addItem = useCartStore((s) => s.addItem);
  const openCartDrawer = useUIStore((s) => s.openCartDrawer);
  const addRecentlyViewed = useUIStore((s) => s.addRecentlyViewed);
  const toggleWishlist = useWishlistStore((s) => s.toggleItem);
  const isWishlisted = useIsWishlisted(product.handle);

  useEffect(() => {
    addRecentlyViewed(product.handle);
  }, [product.handle, addRecentlyViewed]);

  // The page may be up to a minute old: refresh stock per size straight away.
  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/availability?handles=${product.handle}`, { signal: controller.signal })
      .then((res) => (res.ok ? (res.json() as Promise<AvailabilityResult>) : null))
      .then((result) => {
        const live = result?.items.find((item) => item.handle === product.handle);
        if (!live) return;
        setOptions((current) =>
          current.map((option) => ({
            ...option,
            availability:
              live.options.find((o) => o.code === option.code)?.availability ??
              option.availability,
          }))
        );
      })
      .catch(() => {
        // Keep the page's own availability.
      });
    return () => controller.abort();
  }, [product.handle]);

  const info = categoryInfo(product.attributes.category);
  const slots = sizeSlots(options, preview);
  // Piece groups ("With / Without Dupatta").
  const pieces = preview && info ? info.pieces : [];
  const activeChoice: SetChoice = preview ? choice : {};
  // Only the complete suit can go in the bag: the server prices every line from handle + size.
  const orderable = isCompleteSet(info, activeChoice);

  const picked = options.find((o) => o.code === size) ?? null;
  // A size that sells out while the page is open can no longer be bought.
  const selected = picked?.availability === "In Stock" ? picked : null;
  const inStock = options.some((o) => o.availability === "In Stock");
  const prices = useMemo(() => [...new Set(options.map((o) => o.price))], [options]);
  // Complete-suit price: the API's price of the chosen size, or the lowest one before a size is chosen.
  const completePrice = selected?.price ?? product.priceFrom;
  const price = orderable ? completePrice : setPrice(completePrice, info, activeChoice);
  const compareAt = orderable ? (selected ? selected.compareAtPrice : product.compareAtPriceFrom) : null;
  const discount = discountPercent(price, compareAt);
  const includes = includedPieces(info, activeChoice);

  // Offer strip: only what is true for this piece right now.
  const offerCandidates: (OfferLine | null)[] = [
    discount > 0 && compareAt
      ? {
          key: "saving",
          content: (
            <>
              You save <span className="font-bold text-terracotta">{formatPrice(compareAt - price)}</span> ({discount}%)
            </>
          ),
        }
      : null,
    product.shipping.mode === "free" ? { key: "free-shipping", content: "Free shipping on this piece" } : null,
    ...offers.slice(0, 2).map((offer, i) => ({ key: `offer-${i}`, content: offer.text, href: offer.href })),
  ];
  const offerLines = offerCandidates.filter((line): line is OfferLine => line !== null);
  const sizeCodes = options.map((o) => o.code);

  /** Adds the chosen size; returns false (and points at the size picker) when none is chosen. */
  const addToCart = ({ openBag }: { openBag: boolean }) => {
    if (!selected) {
      setSizeError(true);
      setNudge((n) => n + 1);
      // On mobile the picker may be off screen behind the sticky bar.
      sizeRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      return false;
    }
    // A combination other than the complete suit goes in as a DEMO line (sample price, never ordered).
    const combo = orderable
      ? null
      : { key: setKey(info, activeChoice) ?? "set", label: setLabel(info, activeChoice), choice: activeChoice, price };
    const result = addItem({ product, option: selected, quantity: qty, set: combo });
    setSizeError(false);
    setNotice(
      result.capped
        ? `You can add up to ${MAX_QUANTITY} pieces of one size. Your bag now has ${result.quantity}.`
        : null
    );
    if (openBag) {
      // The photo flies into the bag first, then the bag opens on the new line.
      const id = cartItemId(product.handle, selected.code, combo?.key);
      setAdded(true);
      window.setTimeout(() => setAdded(false), 1800);
      void flyToBag(document.querySelector<HTMLElement>("[data-product-photo]"), product.images[0]?.url).then(() =>
        openCartDrawer(id)
      );
    }
    return true;
  };
  const buyNow = () => {
    if (addToCart({ openBag: false })) router.push("/checkout");
  };

  const { category, fabric, colour } = product.attributes;
  const details = [
    category && { label: "Category", value: categoryLabel(category) },
    fabric && { label: "Fabric", value: attributeLabel(fabric) },
    colour && { label: "Colour", value: attributeLabel(colour) },
  ].filter(Boolean) as { label: string; value: string }[];
  // Studio often repeats "Fabric: Cotton" / "Colour: Blue" as highlights: show those once, in the list.
  const listed = new Map(details.map((d) => [d.label.toLowerCase(), attributeKey(d.value)]));
  const highlights = product.highlights.filter((h) => {
    const [, name, value] = /^\s*([^:]{1,30}):\s*(.+?)\s*$/.exec(h) ?? [];
    return !(name && listed.get(name.trim().toLowerCase()) === attributeKey(value));
  });

  const shippingText =
    product.shipping.mode === "free"
      ? "Free shipping on this product."
      : product.shipping.mode === "own"
        ? `Shipping: ${formatPrice(product.shipping.charge)} for the first piece${
            product.shipping.extraCharge > 0
              ? `, ${formatPrice(product.shipping.extraCharge)} for each additional piece`
              : ""
          }.`
        : "Shipping is calculated at checkout based on your delivery state.";

  const accordion = [
    (product.description.html || details.length > 0 || highlights.length > 0) && {
      id: "details",
      title: "Product Details",
      content: (
        <div className="space-y-5">
          {product.description.html && (
            <div className="dogri-rich-text" dangerouslySetInnerHTML={{ __html: product.description.html }} />
          )}
          {details.length > 0 && (
            <dl className="divide-y divide-border border-y border-border">
              {details.map((d) => (
                <div key={d.label} className="grid grid-cols-[6.5rem_1fr] gap-x-4 py-2.5">
                  <dt className="text-[10.5px] uppercase tracking-[0.18em] text-muted">{d.label}</dt>
                  <dd>{d.value}</dd>
                </div>
              ))}
            </dl>
          )}
          {highlights.length > 0 && (
            <ul className="list-disc space-y-1 pl-5">
              {highlights.map((h) => (
                <li key={h}>{h}</li>
              ))}
            </ul>
          )}
        </div>
      ),
    },
    {
      id: "size-fit",
      title: "Size & Fit",
      content: (
        <div className="space-y-3">
          {sizeCodes.length > 0 && <p>Sizes offered: {sizeCodes.join(", ")}.</p>}
          <p>Between sizes? Take the larger one.</p>
          <button type="button" onClick={() => setGuideOpen(true)} className={textAction}>
            View size guide
          </button>
        </div>
      ),
    },
    {
      id: "shipping",
      title: "Shipping Information",
      content: (
        <p>
          {shippingText}{" "}
          {shippingPageHref && (
            <Link href={shippingPageHref} className="underline underline-offset-4 hover:text-terracotta">
              Read our shipping policy
            </Link>
          )}
        </p>
      ),
    },
    {
      id: "returns",
      title: "Returns & Exchanges",
      content: (
        <p>
          Easy returns within 7 days of delivery — see our policy for details.{" "}
          <Link href={RETURNS_PAGE_HREF} className="underline underline-offset-4 hover:text-terracotta">
            Returns &amp; exchanges policy
          </Link>
        </p>
      ),
    },
  ].filter(Boolean) as { id: string; title: string; content: React.ReactNode }[];

  const swatch = colour ? COLOUR_FAMILIES.find((f) => f.id === colourFamily(colour))?.hex : null;
  const qtyButton = "grid h-full w-10 place-items-center text-lg leading-none transition-colors hover:text-terracotta disabled:opacity-30";
  const heartFill = isWishlisted && "fill-terracotta text-terracotta";
  const wishlistButton = (box: string, icon: string) => (
    <button
      type="button"
      aria-label={isWishlisted ? "Remove from wishlist" : "Add to wishlist"}
      aria-pressed={isWishlisted}
      onClick={() => toggleWishlist(product)}
      className={cn("grid place-items-center border border-border bg-white transition-colors hover:border-charcoal", box)}
    >
      <Heart className={cn(icon, heartFill)} strokeWidth={1.5} />
    </button>
  );

  return (
    <div className="flex flex-col">
      {process.env.NODE_ENV !== "production" && (
        <Suspense fallback={null}>
          <PreviewParam onChange={setPreviewParam} />
        </Suspense>
      )}

      {product.subtitle && (
        <p className="text-[10.5px] uppercase tracking-[0.3em] text-muted">{product.subtitle}</p>
      )}
      <h1 className="mt-2 font-serif text-[20px] font-normal leading-[1.25] tracking-[0.02em] md:text-[22px]">
        {product.title}
      </h1>

      <div className="mt-3 flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
        <span className="text-[15px] font-semibold">
          {!selected && prices.length > 1 ? <span className="mr-1.5 text-[12px] font-normal text-muted">From</span> : null}
          {formatPrice(price)}
        </span>
        {discount > 0 && compareAt && (
          <>
            <span className="text-[13px] text-muted line-through">{formatPrice(compareAt)}</span>
            <span className="text-[12px] text-terracotta">{discount}% off</span>
          </>
        )}
      </div>
      <p className="mt-1 text-[11px] text-muted">Inclusive of all taxes. Shipping calculated at checkout.</p>
      {includes.length > 0 && (
        <p className="mt-2 text-[12px] text-charcoal/80" aria-live="polite">
          <span className="mr-1.5 text-[10.5px] uppercase tracking-[0.18em] text-muted">Includes</span>
          {includes.join(" · ")}
        </p>
      )}
      <OfferStrip items={offerLines} className="mt-4" />

      <div className="my-6 h-px bg-border" />

      {colour && (
        <p className="mb-5 flex items-center gap-2.5 text-[12.5px]">
          <span className="text-[11px] uppercase tracking-[0.2em] text-muted">Colour</span>
          {swatch && <span aria-hidden className="h-3.5 w-3.5 ring-1 ring-charcoal/20" style={{ background: swatch }} />}
          <span>{attributeLabel(colour)}</span>
        </p>
      )}

      <div
        ref={sizeRef}
        className={cn("mb-6 scroll-mt-32 transition-colors", sizeError && "-m-3 bg-terracotta/[0.06] p-3")}
      >
        <div className="mb-3 flex items-center justify-between gap-4">
          <p className={optionLabel}>
            <span id={`${uid}-size`}>{info?.mainPiece ?? "Size"}</span>
            {selected ? <span className="ml-2 normal-case tracking-normal text-charcoal">{selected.code}</span> : null}
          </p>
          <button type="button" onClick={() => setGuideOpen(true)} className={textAction}>
            Size guide
          </button>
        </div>
        <div
          key={nudge}
          className={cn("flex flex-wrap gap-2", sizeError && nudge > 0 && "attention-shake")}
          role="radiogroup"
          aria-labelledby={`${uid}-size`}
        >
          {slots.map((slot) => {
            if (slot.kind === "coming-soon") {
              // Planned size the store doesn't sell yet: shown, never selectable.
              return (
                <button
                  key={slot.code}
                  type="button"
                  role="radio"
                  aria-checked={false}
                  aria-disabled="true"
                  disabled
                  aria-label={`${slot.code} (coming soon)`}
                  className={cn(optionBox, optionBoxOff, "flex h-10 min-w-12 flex-col items-center justify-center border-dashed px-4 leading-none")}
                >
                  <span>{slot.code}</span>
                  <span className="mt-1 text-[9px] uppercase tracking-[0.12em]">Soon</span>
                </button>
              );
            }
            const { option } = slot;
            const unavailable = option.availability === "Sold Out";
            const on = selected?.code === option.code;
            return (
              <button
                key={option.code}
                type="button"
                role="radio"
                aria-checked={on}
                disabled={unavailable}
                aria-label={`${option.code}${unavailable ? " (sold out)" : ""}`}
                onClick={() => {
                  setSize(option.code);
                  setSizeError(false);
                }}
                className={cn(
                  optionBox,
                  "h-10 min-w-12 px-4",
                  unavailable ? `${optionBoxOff} line-through` : on ? optionBoxOn : optionBoxIdle,
                  sizeError && !unavailable && !on && "attention-ring border-terracotta"
                )}
              >
                {option.code}
              </button>
            );
          })}
        </div>
        {sizeError && (
          <p
            key={`msg-${nudge}`}
            className="badge-pop mt-3 flex items-center gap-2 border-l-2 border-terracotta bg-white px-3 py-2 text-[12.5px] font-semibold text-terracotta"
            role="alert"
          >
            <CircleAlert className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden />
            Please select a size to continue.
          </p>
        )}
      </div>

      {/* One group per optional piece. Default is every piece (the complete suit). */}
      {pieces.map(({ piece, name }) => {
        const included = activeChoice[piece] !== false;
        // What leaving the piece out takes off the complete-suit price (sample prices, see set-options).
        const saving = pieceAddOn(completePrice, piece);
        const choose = (value: boolean) => setChoice((current) => ({ ...current, [piece]: value }));
        return (
          <div key={piece} className="mb-6">
            <p id={`${uid}-${piece}`} className={cn(optionLabel, "mb-3")}>
              {name}
            </p>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-labelledby={`${uid}-${piece}`}>
              <button
                type="button"
                role="radio"
                aria-checked={included}
                onClick={() => choose(true)}
                className={cn(optionBox, "flex min-h-11 min-w-[8.5rem] items-center justify-center px-4 py-1.5", included ? optionBoxOn : optionBoxIdle)}
              >
                With {name}
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={!included}
                aria-label={saving > 0 ? `Without ${name}, save ${formatPrice(saving)}` : undefined}
                onClick={() => choose(false)}
                className={cn(optionBox, "flex min-h-11 min-w-[8.5rem] flex-col items-center justify-center px-4 py-1.5 leading-tight", !included ? optionBoxOn : optionBoxIdle)}
              >
                <span>Without {name}</span>
                {saving > 0 && <span className={cn(optionNote, !included ? "opacity-80" : "text-terracotta")}>Save {formatPrice(saving)}</span>}
              </button>
            </div>
          </div>
        );
      })}

      {!inStock && <p className="mb-4 text-[11px] uppercase tracking-[0.18em] text-terracotta">Currently sold out</p>}
      {notice && (
        <p className="mb-4 text-[13px]" role="status">
          {notice}
        </p>
      )}

      {/* Quantity, Add to bag, Buy it now and the heart in one compact row (md and up). Phones show the
          quantity here and buy from the sticky bar. */}
      <p className={cn(fieldLabel, "md:sr-only")}>Quantity</p>
      <div className="flex max-w-[34rem] items-stretch gap-2">
        <div className="inline-flex h-11 shrink-0 items-center border border-border bg-white" role="group" aria-label="Quantity">
          <button type="button" aria-label="Decrease quantity" className={qtyButton} disabled={qty <= 1} onClick={() => setQty((q) => Math.max(1, q - 1))}>
            −
          </button>
          <span className="w-8 text-center text-[14px] tabular-nums" aria-live="polite">
            {qty}
          </span>
          <button type="button" aria-label="Increase quantity" className={qtyButton} disabled={qty >= MAX_QUANTITY} onClick={() => setQty((q) => Math.min(MAX_QUANTITY, q + 1))}>
            +
          </button>
        </div>
        <div className="hidden min-w-0 flex-1 gap-2 md:flex">
          <button
            type="button"
            disabled={!inStock}
            onClick={() => addToCart({ openBag: true })}
            className={cn(added ? btnSuccess : btnPrimary, "h-11 min-w-0 flex-1 px-3")}
          >
            {added && <Check className="h-4 w-4" />}
            {added ? "Added" : sizeError ? "Select a size" : "Add to bag"}
          </button>
          {orderable && (
            <button type="button" disabled={!inStock} onClick={buyNow} className={cn(btnOutline, "h-11 min-w-0 flex-1 px-3")}>
              Buy it now
            </button>
          )}
          {wishlistButton("h-11 w-11 shrink-0", "h-4 w-4")}
        </div>
      </div>

      {!orderable && (
        <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] leading-snug text-muted" role="status">
          <span>
            <span className="mr-1.5 text-[10px] uppercase tracking-[0.18em] text-terracotta">Demo</span>
            This combination can go in your bag, but only the complete suit can be ordered for now.
          </span>
          <button type="button" onClick={() => setChoice({})} className={textAction}>
            Choose complete suit
          </button>
        </p>
      )}

      <p className="mt-4 flex items-center gap-2 text-[12px] leading-snug text-charcoal/80">
        <Truck className="h-4 w-4 shrink-0 text-terracotta" strokeWidth={1.4} aria-hidden />
        {DELIVERY_PROMISE}
      </p>
      <a
        href={whatsappHref}
        target="_blank"
        rel="noopener noreferrer"
        className="group mt-3 inline-flex items-center gap-2 self-start text-[12px] leading-snug text-charcoal/80"
      >
        <MessageCircle className="h-4 w-4 shrink-0 text-terracotta" strokeWidth={1.4} aria-hidden />
        <span>
          Need help choosing?{" "}
          <span className="underline decoration-charcoal/35 underline-offset-[5px] transition-colors group-hover:text-terracotta group-hover:decoration-terracotta">
            WhatsApp us
          </span>
          <span className="sr-only"> (opens in a new tab)</span>
        </span>
      </a>

      {/* Small promises */}
      <ul className="mt-6 grid grid-cols-3 divide-x divide-border border-y border-border py-4 text-center text-[10px] uppercase leading-snug tracking-[0.14em]">
        <li className="flex flex-col items-center gap-2 px-2">
          <MapPin className="h-[18px] w-[18px] text-terracotta" strokeWidth={1.3} /> Ships across India
        </li>
        <li className="flex flex-col items-center gap-2 px-2">
          <RotateCcw className="h-[18px] w-[18px] text-terracotta" strokeWidth={1.3} /> 7-day returns
        </li>
        <li className="flex flex-col items-center gap-2 px-2">
          <ShieldCheck className="h-[18px] w-[18px] text-terracotta" strokeWidth={1.3} /> Secure checkout
        </li>
      </ul>

      <div className="mt-6 border-t border-border">
        {accordion.map((item) => (
          <Disclosure key={item.id} title={item.title} defaultOpen={item.id === accordion[0]?.id}>
            {item.content}
          </Disclosure>
        ))}
      </div>

      <p className="mt-6 text-[12px] leading-relaxed text-muted">
        Need help? Call{" "}
        <a href={`tel:${BRAND.phone.replace(/\s+/g, "")}`} className="text-charcoal underline underline-offset-4 hover:text-terracotta">
          {BRAND.phone}
        </a>{" "}
        or write to{" "}
        <a href={`mailto:${BRAND.email}`} className="text-charcoal underline underline-offset-4 hover:text-terracotta">
          {BRAND.email}
        </a>
        .
      </p>

      {/* Mobile sticky bar (keep its height in step with launcherOffset() in ChatWidget) */}
      <div className="fixed inset-x-0 bottom-0 z-40 flex items-center gap-2 border-t border-border bg-ivory p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:hidden">
        {wishlistButton("h-11 w-11 shrink-0", "h-[18px] w-[18px]")}
        <button
          type="button"
          disabled={!inStock}
          onClick={() => addToCart({ openBag: true })}
          className={cn(added ? btnSuccess : btnPrimary, "h-11 flex-1")}
        >
          {added && <Check className="h-4 w-4" />}
          {added ? "Added" : sizeError ? "Select a size" : "Add to bag"}
        </button>
        {orderable && (
          <button type="button" disabled={!inStock} onClick={buyNow} className={cn(btnOutline, "h-11 px-4")}>
            Buy now
          </button>
        )}
      </div>

      <BodyPortal>
        <Modal open={guideOpen} onClose={() => setGuideOpen(false)} title="Size Guide">
          <SizeGuideContent
            chart={product.sizeChart}
            title={product.title}
            sizes={slots.map((slot) => slot.code)}
            highlight={selected?.code}
          />
        </Modal>
      </BodyPortal>
    </div>
  );
}
