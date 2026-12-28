"use client";

import { setName, sizeLabel, splitSize, useSizeOptions, type SizeOptionsData } from "@/lib/sizes";
import { trackViewItem } from "@/lib/tracking";
import { usePdpSetStore } from "@/store/pdp-set-store";
import Link from "next/link";
import { StoreImage } from "@/components/ui/StoreImage";
import { Check, ChevronDown, CircleAlert, Clock3, Heart, Ruler } from "lucide-react";
import { Suspense, useEffect, useId, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  btnOutline,
  btnPrimary,
  btnSuccess,
  optionBox,
  optionBoxIdle,
  optionBoxOff,
  optionBoxOn,
  optionNote,
  optionLabel,
  textAction,
} from "@/components/commerce/ui";
import { BodyPortal } from "@/components/product/BodyPortal";
import { NotifyMe } from "@/components/product/NotifyMe";
import { GiftWrapToggle } from "@/components/product/GiftWrapToggle";
import { SizeGuideContent } from "@/components/product/SizeGuide";
import { AskQuestion, DeliveryCheck, HelpCard, ShareRow } from "@/components/product/ProductExtras";
import { Modal } from "@/components/ui/Modal";
import { BRAND } from "@/lib/constants";
import { attributeKey, attributeLabel, categoryLabel } from "@/lib/dogri/listing";
import {
  categoryInfo,
  isCompleteSet,
  isSetPreview,
  setKey,
  setLabel,
  setPrice,
  sizeSlots,
  type PlannedSize,
  type SetChoice,
} from "@/lib/set-options";
import { whatsappChatHref } from "@/lib/whatsapp";
import { SocialIcon } from "@/components/ui/SocialIcon";
import { colourFamily, COLOUR_FAMILIES } from "@/lib/dogri/colour";
import { flyToBag } from "@/lib/fly-to-bag";
import type { AvailabilityResult } from "@/lib/dogri/types";
import { cn, discountPercent } from "@/lib/utils";
import { MAX_QUANTITY, cartItemId, useCartStore } from "@/store/cart-store";
import { useIsWishlisted, useWishlistStore } from "@/store/wishlist-store";
import { useUIStore } from "@/store/ui-store";
import type { ProductDetail, ProductOption, SizeCode } from "@/types";
import { useFormatPrice } from "@/lib/use-price";
import { useIsInternational, useListingPrice, useShipsToVisitor } from "@/lib/use-international";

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
    <div className="border-t border-border first:border-t-0">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-4 px-5 py-[18px] text-left"
      >
        <span className="text-[13px] uppercase tracking-[0.14em] text-charcoal/80">{title}</span>
        <ChevronDown
          className={cn("h-5 w-5 shrink-0 text-charcoal/60 transition-transform duration-300", open && "rotate-180")}
          strokeWidth={1.1}
        />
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
          <div className="px-5 pb-5 text-[13px] leading-relaxed text-charcoal/80">{children}</div>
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

/** Page of the returns policy (a standard page in Storefront Studio). */
const RETURNS_PAGE_HREF = "/pages/returns-exchanges";

export function ProductDetailsClient({
  product,
  sizeOptions = null,
  shippingPageHref,
}: {
  product: ProductDetail;
  sizeOptions?: SizeOptionsData | null;
  /** Link to the shipping policy page, when Storefront Studio has one. */
  shippingPageHref: string | null;
}) {
  const formatPrice = useFormatPrice();
  const listingPrice = useListingPrice();
  const shipsToVisitor = useShipsToVisitor();
  const international = useIsInternational();
  const [options, setOptions] = useState<ProductOption[]>(product.options);
  // A product sold in one size only needs no choice.
  const [size, setSize] = useState<SizeCode | null>(() => {
    const available = product.options.filter((o) => o.availability === "In Stock");
    return product.options.length === 1 && available.length === 1 ? available[0].code : null;
  });
  const [notice, setNotice] = useState<string | null>(null);
  const sizeRef = useRef<HTMLDivElement>(null);
  const [qty, setQty] = useState(1);
  // "Make it a gift": the bag line is marked for gift wrap; checkout opens with it ticked.
  const [giftWrap, setGiftWrap] = useState(false);
  const [sizeError, setSizeError] = useState(false);
  // A planned size (3XL-5XL) the shopper picked before it is in stock: offer a WhatsApp alert.
  const [soonSize, setSoonSize] = useState<PlannedSize | null>(null);
  // Bumped on every "add" without a size, so the shake replays each time.
  const [nudge, setNudge] = useState(0);
  const [guideOpen, setGuideOpen] = useState(false);
  const [added, setAdded] = useState(false);
  // Set options (other combinations, sizes 3XL-5XL): shown and selectable. Other combinations go in
  // the bag as demo lines; only the complete suit can be ordered until the Store API sells the rest.
  const [previewParam, setPreviewParam] = useState<string | null>(null);
  // Real set combinations from the Store ("M/no-dupatta"); when a product has them, the sample
  // set preview is not used.
  const realSets = useMemo(
    () => [...new Set(options.map((o) => splitSize(o.code).set).filter(Boolean))],
    [options]
  );
  // Sets with at least one size in stock; sold-out sets and sizes are not shown at all.
  const stockedSets = useMemo(
    () => ["", ...realSets].filter((code) => options.some((o) => splitSize(o.code).set === code && o.availability === "In Stock")),
    [options, realSets]
  );
  const [pickedSet, setSetCode] = useState("");
  // If the chosen set has nothing left in stock, use the first set that does.
  const setCode =
    stockedSets.length === 0 || stockedSets.includes(pickedSet) ? pickedSet : stockedSets[0];
  const selectGallerySet = usePdpSetStore((state) => state.select);
  useEffect(() => {
    selectGallerySet(product.handle, setCode);
  }, [product.handle, setCode, selectGallerySet]);
  const sizeNames = useSizeOptions(sizeOptions);
  const shownOptions = useMemo(
    () => options.filter((o) => splitSize(o.code).set === setCode && o.availability === "In Stock"),
    [options, setCode]
  );
  const viewed = useRef<string | null>(null);
  useEffect(() => {
    const shown = shownOptions[0] ?? product.options[0];
    if (!shown || viewed.current === product.handle) return;
    viewed.current = product.handle;
    trackViewItem({
      handle: product.handle,
      title: product.title,
      size: shown.code,
      price: shown.price,
      quantity: 1,
      options: product.options,
    });
  }, [product, shownOptions]);
  const preview = isSetPreview(previewParam) && realSets.length === 0;
  const [choice, setChoice] = useState<SetChoice>({});
  const uid = useId();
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
  const slots = sizeSlots(shownOptions, preview);
  // Piece groups ("With / Without Dupatta").
  const pieces = info ? info.pieces : [];
  const codeFor = (c: SetChoice): string => {
    const left = pieces.filter(({ piece }) => c[piece] === false);
    if (left.length === 0) return "";
    const keep = new Set<string>(["top", ...pieces.filter(({ piece }) => c[piece] !== false).map(({ piece }) => piece)]);
    const match = sizeNames?.sets.find((x) => x.pieces.length === keep.size && x.pieces.every((pc) => keep.has(pc)));
    return match?.code ?? left.map(({ piece }) => `no-${piece}`).join("-");
  };
  const cheapestIn = (code: string) =>
    options
      .filter((o) => splitSize(o.code).set === code)
      .reduce<ProductOption | null>((min, o) => (min === null || o.price < min.price ? o : min), null);
  const setFrom = (code: string) => cheapestIn(code)?.price ?? null;
  const pickSet = (code: string) => {
    setSetCode(code);
    if (size) {
      const base = splitSize(size).size;
      const key = code ? `${base}/${code}` : base;
      setSize(options.some((o) => o.code === key && o.availability === "In Stock") ? key : null);
    }
  };
  const activeChoice: SetChoice = preview ? choice : {};
  // Real sets: the With / Without buttons always mirror the set whose price is shown, so a set that
  // is not in stock can never look picked while the full-set price stays on screen.
  const keeps = (code: string, piece: string): boolean => {
    if (!code) return true;
    const kept = sizeNames?.sets.find((x) => x.code === code)?.pieces;
    if (kept) return kept.includes(piece);
    return code === "top-only" ? false : !code.split("-").includes(piece);
  };
  const shownChoice: SetChoice = preview
    ? choice
    : Object.fromEntries(pieces.map(({ piece }) => [piece, keeps(setCode, piece)]));
  // Only the complete suit can go in the bag: the server prices every line from handle + size.
  const orderable = isCompleteSet(info, activeChoice);

  const picked = options.find((o) => o.code === size) ?? null;
  // A size that sells out while the page is open can no longer be bought.
  const selected = picked?.availability === "In Stock" ? picked : null;
  const inStock = options.some((o) => o.availability === "In Stock");
  // Complete-suit price: the API's price of the chosen size, or the lowest one before a size is chosen.
  const setCheapest = cheapestIn(setCode);
  const completePrice = selected?.price ?? setCheapest?.price ?? product.priceFrom;
  const price = orderable ? completePrice : setPrice(completePrice, info, activeChoice);
  const compareAt = orderable
    ? selected
      ? selected.compareAtPrice
      : setCode
        ? null
        : setCheapest
          ? setCheapest.compareAtPrice
          : product.compareAtPriceFrom
    : null;
  // Outside India the complete suit shows its outside-India price (no "was" price).
  const shownPrice = orderable ? listingPrice(product.handle, price) : price;
  const discount = shownPrice === price ? discountPercent(price, compareAt) : 0;
  // Size & Fit: in-stock sizes once each ("M, L, XL"), and the in-stock sets by name.
  const sizeCodes = [...new Set(options.filter((o) => o.availability === "In Stock").map((o) => splitSize(o.code).size))];
  const setNames = stockedSets.filter(Boolean).map((code) => setName(code, sizeNames));
  const notifyHref = soonSize
    ? whatsappChatHref(
        `Hi ${BRAND.name}, please let me know when ${product.title} is available in size ${soonSize}. /products/${product.handle}`
      )
    : "#";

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
    const result = addItem({ product, option: selected, quantity: qty, set: combo, allOptions: options, giftWrap: giftWrap && !combo });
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
  // Highlights that only repeat the table above ("Fabric: Cotton", "Chanderi fabric", "Red") are
  // left out, so each fact shows once.
  const listed = new Map(details.map((d) => [d.label.toLowerCase(), attributeKey(d.value)]));
  const repeats = new Set(
    details.flatMap((d) => [attributeKey(d.value), attributeKey(`${d.value} ${d.label}`)])
  );
  const highlights = product.highlights.filter((h) => {
    const [, name, value] = /^\s*([^:]{1,30}):\s*(.+?)\s*$/.exec(h) ?? [];
    if (name && listed.get(name.trim().toLowerCase()) === attributeKey(value)) return false;
    return !repeats.has(attributeKey(h));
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
  const shippingNote = international
    ? "Shipping outside India is calculated at checkout by country."
    : shippingText;

  const accordion = [
    (product.description.html || details.length > 0 || highlights.length > 0) && {
      id: "details",
      title: "Description",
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
          {sizeCodes.length > 0 && <p>Sizes available: {sizeCodes.join(", ")}.</p>}
          {setNames.length > 0 && <p>Also available as: {setNames.join(", ")}.</p>}
          <p>Between sizes? Take the larger one.</p>
          <button type="button" onClick={() => setGuideOpen(true)} className={textAction}>
            View size guide
          </button>
        </div>
      ),
    },
    {
      id: "shipping",
      title: "Shipping & COD",
      content: (
        <div className="space-y-2">
          <p>{shippingNote}</p>
          <p>We ship worldwide from Jaipur. Cash on delivery is available on orders across India.</p>
          {shippingPageHref && (
            <Link href={shippingPageHref} className="inline-block underline underline-offset-4 hover:text-terracotta">
              Read our shipping policy
            </Link>
          )}
        </div>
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
    {
      id: "manufacturer",
      title: "Manufacturer's Details",
      content: (
        <dl className="space-y-1.5">
          <div>
            <dt className="inline text-muted">Manufactured &amp; marketed by: </dt>
            <dd className="inline">{BRAND.name}, {BRAND.address}</dd>
          </div>
          <div>
            <dt className="inline text-muted">Country of origin: </dt>
            <dd className="inline">India</dd>
          </div>
          <div>
            <dt className="inline text-muted">Customer care: </dt>
            <dd className="inline">
              <span className="whitespace-nowrap">{BRAND.phone}</span> · {BRAND.email}
            </dd>
          </div>
        </dl>
      ),
    },
    {
      id: "disclaimer",
      title: "Disclaimer",
      content: (
        <p>
          Colours may look slightly different on your screen than in person. Hand-block prints and hand finishing
          mean small variations in pattern and colour from piece to piece: that is the mark of handmade, not a flaw.
        </p>
      ),
    },
    {
      id: "ask",
      title: "Ask a Question",
      content: <AskQuestion productTitle={product.title} />,
    },
  ].filter(Boolean) as { id: string; title: string; content: React.ReactNode }[];

  const swatch = colour ? COLOUR_FAMILIES.find((f) => f.id === colourFamily(colour))?.hex : null;
  const colourOptions = product.colours ?? [];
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
      <Heart key={isWishlisted ? "on" : "off"} className={cn(icon, heartFill, isWishlisted && "heart-pop")} strokeWidth={1.5} />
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
      {/* Full-width title; share icons sit on their own row underneath so long names never wrap early. */}
      <h1 className="mt-2 text-[22px] font-normal leading-[1.3] tracking-[0.02em] text-charcoal md:text-[26px]">{product.title}</h1>
      <ShareRow title={product.title} handle={product.handle} compact className="mt-3 justify-end" />

      <div className="mt-4 flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="text-[22px] font-bold tracking-[0.01em] text-charcoal md:text-[24px]">
          {formatPrice(shownPrice)}
        </span>
        {discount > 0 && compareAt && (
          <>
            <span className="text-[15px] text-muted line-through">{formatPrice(compareAt)}</span>
            <span className="bg-terracotta px-2 py-0.5 text-[11px] font-bold uppercase tracking-[0.12em] text-white">{discount}% off</span>
          </>
        )}
      </div>
      <p className="mt-1 text-[12px] text-muted">Tax included. Shipping calculated at checkout.</p>
      {!shipsToVisitor(product.handle) && (
        <p className="mt-2 border-l-2 border-terracotta bg-terracotta/[0.05] px-3 py-2 text-[12.5px] font-semibold text-terracotta">
          Ships within India only. This piece can&apos;t be delivered outside India.
        </p>
      )}

      <div className="my-6 h-px bg-gradient-to-r from-terracotta/45 via-gold/40 to-transparent" />

      {colour && (
        <p className="mb-3 flex items-center gap-2.5 text-[12.5px]">
          <span className="text-[11px] uppercase tracking-[0.2em] text-muted">Colour</span>
          {swatch && <span aria-hidden className="h-3.5 w-3.5 ring-1 ring-charcoal/20" style={{ background: swatch }} />}
          <span>{attributeLabel(colour)}</span>
        </p>
      )}
      {colourOptions.length > 1 && (
        <ul aria-label="Other colours" className={cn("flex flex-wrap gap-2", colour ? "mb-6" : "mb-6 mt-1")}>
          {colourOptions.map((c) => {
            const name = c.colour ? attributeLabel(c.colour) : c.title;
            const dot = c.colour ? COLOUR_FAMILIES.find((f) => f.id === colourFamily(c.colour as string))?.hex : null;
            const inner = (
              <>
                <span className="img-skeleton relative block aspect-[4/5] w-14 overflow-hidden bg-sand">
                  {c.image ? (
                    <StoreImage src={c.image.url} alt={name} fill sizes="56px" className="object-cover" />
                  ) : (
                    <span aria-hidden className="absolute inset-2 rounded-full" style={{ background: dot ?? "#e8e2d8" }} />
                  )}
                </span>
                <span className="mt-1 block max-w-14 truncate text-center text-[10.5px]">{name}</span>
              </>
            );
            return (
              <li key={c.handle}>
                {c.current ? (
                  <span aria-current="true" title={name} className="block ring-1 ring-charcoal ring-offset-2 ring-offset-ivory">
                    {inner}
                  </span>
                ) : (
                  <Link href={`/products/${c.handle}`} title={name} className="block opacity-90 ring-1 ring-transparent ring-offset-2 ring-offset-ivory transition hover:opacity-100 hover:ring-charcoal/40">
                    {inner}
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <div
        ref={sizeRef}
        className={cn("mb-6 scroll-mt-32 transition-colors", sizeError && "-m-3 bg-terracotta/[0.06] p-3")}
      >
        <div className="mb-3 flex items-center justify-between gap-4">
          <p className={optionLabel}>
            <span id={`${uid}-size`}>{info?.mainPiece ?? "Size"}</span>
            {selected ? <span className="ml-2 normal-case tracking-normal text-charcoal">{sizeLabel(selected.code, sizeNames)}</span> : null}
          </p>
          <button
            type="button"
            onClick={() => setGuideOpen(true)}
            className="-my-2 inline-flex items-center gap-1.5 py-2 text-[11px] font-bold uppercase tracking-[0.16em] text-charcoal underline decoration-charcoal/40 underline-offset-[5px] transition-colors hover:text-terracotta hover:decoration-terracotta"
          >
            <Ruler className="h-4 w-4" strokeWidth={1.4} aria-hidden /> Size chart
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
              // Planned size arriving in a few days: selectable, and it offers a WhatsApp alert
              // instead of the bag. Once Studio sells the size it becomes a normal option.
              const onSoon = soonSize === slot.code;
              return (
                <button
                  key={slot.code}
                  type="button"
                  role="radio"
                  aria-checked={onSoon}
                  aria-label={`${slot.code} (arriving soon)`}
                  onClick={() => {
                    setSoonSize(slot.code);
                    setSize(null);
                    setSizeError(false);
                  }}
                  className={cn(
                    optionBox,
                    "flex h-10 min-w-12 flex-col items-center justify-center border-dashed px-4 leading-none transition-colors",
                    onSoon
                      ? "border-solid border-terracotta bg-terracotta/[0.08] text-terracotta"
                      : "border-charcoal/35 bg-white text-charcoal hover:border-terracotta hover:text-terracotta"
                  )}
                >
                  <span>{slot.code}</span>
                  <span className="mt-1 text-[8.5px] font-bold uppercase tracking-[0.1em] text-terracotta">Soon</span>
                </button>
              );
            }
            const { option } = slot;
            const on = selected?.code === option.code;
            return (
              <button
                key={option.code}
                type="button"
                role="radio"
                aria-checked={on}
                aria-label={splitSize(option.code).size}
                onClick={() => {
                  setSize(option.code);
                  setSoonSize(null);
                  setSizeError(false);
                }}
                className={cn(
                  optionBox,
                  "h-10 min-w-12 px-4",
                  on ? optionBoxOn : optionBoxIdle,
                  sizeError && !on && "attention-ring border-terracotta"
                )}
              >
                {splitSize(option.code).size}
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
        {soonSize && (
          <p role="status" className="badge-pop mt-3 flex items-start gap-2.5 border border-terracotta/25 bg-terracotta/[0.05] px-3.5 py-3 text-[12.5px] leading-snug text-charcoal">
            <Clock3 className="mt-0.5 h-4 w-4 shrink-0 text-terracotta" strokeWidth={1.6} aria-hidden />
            <span>
              <b className="text-terracotta">{soonSize}</b> arrives in a few days. Tap{" "}
              <b>Notify me on WhatsApp</b> and we&apos;ll message you the moment it&apos;s in stock.
            </span>
          </p>
        )}
        <NotifyMe
          handle={product.handle}
          soldOutSizes={options.filter((o) => o.availability === "Sold Out").map((o) => o.code)}
        />
      </div>

      {stockedSets.length > 1 && pieces.length === 0 && (
        <div className="mb-6">
          <p id={`${uid}-set`} className={cn(optionLabel, "mb-3")}>
            Set
          </p>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-labelledby={`${uid}-set`}>
            {stockedSets.map((code) => {
              const on = setCode === code;
              const from = options
                .filter((o) => splitSize(o.code).set === code)
                .reduce<number | null>((min, o) => (min === null || o.price < min ? o.price : min), null);
              return (
                <button
                  key={code || "complete"}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => pickSet(code)}
                  className={cn(
                    optionBox,
                    "flex min-h-11 min-w-[8.5rem] flex-col items-center justify-center px-4 py-1.5",
                    on ? optionBoxOn : optionBoxIdle
                  )}
                >
                  <span>{setName(code, sizeNames)}</span>
                  {from !== null && <span className={optionNote}>from {formatPrice(from)}</span>}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* One group per optional piece. Default is every piece (the complete suit). */}
      {pieces.map(({ piece, name }) => {
        const included = shownChoice[piece] !== false;
        const choose = (value: boolean) => {
          const next = { ...shownChoice, [piece]: value };
          if (!preview) {
            const code = codeFor(next);
            if (!stockedSets.includes(code)) return;
            pickSet(code);
          }
          setChoice(next);
        };
        const withoutCode = preview ? "" : codeFor({ ...shownChoice, [piece]: false });
        const withCode = preview ? "" : codeFor({ ...shownChoice, [piece]: true });
        const withoutOk = preview || stockedSets.includes(withoutCode);
        const withOk = preview || stockedSets.includes(withCode);
        const withoutFrom = preview ? null : setFrom(withoutCode);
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
                disabled={!withOk}
                onClick={() => choose(true)}
                className={cn(
                  optionBox,
                  "flex min-h-11 min-w-[8.5rem] flex-col items-center justify-center px-4 py-1.5",
                  !withOk ? optionBoxOff : included ? optionBoxOn : optionBoxIdle
                )}
              >
                <span>With {name}</span>
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={!included}
                disabled={!withoutOk}
                onClick={() => choose(false)}
                className={cn(
                  optionBox,
                  "flex min-h-11 min-w-[8.5rem] flex-col items-center justify-center px-4 py-1.5",
                  !withoutOk ? optionBoxOff : !included ? optionBoxOn : optionBoxIdle
                )}
              >
                <span>Without {name}</span>
                {!withoutOk ? (
                  <span className={optionNote}>Not available</span>
                ) : withoutFrom !== null ? (
                  <span className={optionNote}>from {formatPrice(withoutFrom)}</span>
                ) : null}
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

      {/* Buy box: quantity, then Add to bag and Buy it now side by side (md and
          up). Phones show the quantity here and buy from the sticky bar. */}
      <p className={cn(optionLabel, "mb-3")}>Quantity</p>
      <div className="inline-flex h-11 items-center self-start border border-charcoal/25 bg-white" role="group" aria-label="Quantity">
        <button type="button" aria-label="Decrease quantity" className={qtyButton} disabled={qty <= 1} onClick={() => setQty((q) => Math.max(1, q - 1))}>
          −
        </button>
        <span className="w-9 text-center text-[14px] tabular-nums" aria-live="polite">
          {qty}
        </span>
        <button type="button" aria-label="Increase quantity" className={qtyButton} disabled={qty >= MAX_QUANTITY} onClick={() => setQty((q) => Math.min(MAX_QUANTITY, q + 1))}>
          +
        </button>
      </div>

      {soonSize ? (
        <div className="mt-6 hidden grid-cols-[1fr_auto] gap-3 md:grid">
          <a href={notifyHref} target="_blank" rel="noopener noreferrer" className={cn(btnPrimary, "h-[52px] gap-2.5 px-3 text-[12px] tracking-[0.2em]")}>
            <SocialIcon name="whatsapp" className="h-5 w-5" /> Notify me on WhatsApp
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
          {wishlistButton("h-[52px] w-[52px]", "h-5 w-5")}
        </div>
      ) : (
      <div className="mt-6 hidden grid-cols-[1fr_1fr_auto] gap-3 md:grid">
        <button
          type="button"
          disabled={!inStock}
          onClick={() => addToCart({ openBag: true })}
          className={cn(added ? btnSuccess : cn(btnOutline, "bg-white"), "h-[52px] px-3 text-[12px] tracking-[0.2em]")}
        >
          {added && <Check className="h-4 w-4" />}
          {added ? "Added" : sizeError ? "Select a size" : "Add to bag"}
        </button>
        <button
          type="button"
          disabled={!inStock}
          onClick={buyNow}
          className={cn(btnPrimary, "badge-fx h-[52px] px-3 text-[12px] tracking-[0.2em] shadow-[0_14px_30px_-16px] shadow-wine/70")}
        >
          {sizeError ? "Select a size" : "Buy it now"}
        </button>
        {wishlistButton("h-[52px] w-[52px]", "h-5 w-5")}
      </div>
      )}

      {inStock && !soonSize && orderable && (
        <GiftWrapToggle
          checked={giftWrap}
          onChange={(on) => {
            setGiftWrap(on);
            // Already in the bag in this size: update that line too.
            if (selected) {
              const id = cartItemId(product.handle, selected.code);
              if (useCartStore.getState().items.some((i) => i.id === id)) useCartStore.getState().setLineGiftWrap(id, on);
            }
          }}
        />
      )}

      <div className="mt-7">
        <DeliveryCheck />
      </div>

      <div className="mt-6 border border-border bg-white">
        {accordion.map((item) => (
          <Disclosure key={item.id} title={item.title}>
            {item.content}
          </Disclosure>
        ))}
      </div>

      <div className="mt-8">
        <HelpCard productTitle={product.title} />
      </div>

      {/* Mobile sticky bar (keep its height in step with launcherOffset() in ChatWidget) */}
      <div className="fixed inset-x-0 bottom-0 z-40 flex items-center gap-2 border-t border-border bg-ivory p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:hidden">
        {wishlistButton("h-11 w-11 shrink-0", "h-[18px] w-[18px]")}
        {soonSize ? (
          <a href={notifyHref} target="_blank" rel="noopener noreferrer" className={cn(btnPrimary, "h-11 flex-1 gap-2 px-2")}>
            <SocialIcon name="whatsapp" className="h-[18px] w-[18px]" /> Notify me ({soonSize})
          </a>
        ) : (
          <>
            <button
              type="button"
              disabled={!inStock}
              onClick={() => addToCart({ openBag: true })}
              className={cn(added ? btnSuccess : cn(btnOutline, "bg-white"), "h-11 flex-1 px-2")}
            >
              {added && <Check className="h-4 w-4" />}
              {added ? "Added" : "Add to bag"}
            </button>
            <button type="button" disabled={!inStock} onClick={buyNow} className={cn(btnPrimary, "badge-fx h-11 flex-[1.25] px-2")}>
              {sizeError ? "Select a size" : "Buy now"}
            </button>
          </>
        )}
      </div>

      <BodyPortal>
        <Modal open={guideOpen} onClose={() => setGuideOpen(false)} title="Size Guide" wide>
          <SizeGuideContent
            chart={sizeNames?.sizeChart}
            unit={sizeNames?.chartUnit === "cm" ? "cm" : "in"}
          />
        </Modal>
      </BodyPortal>
    </div>
  );
}
