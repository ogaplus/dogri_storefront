"use client";

import { BadgeCheck, Camera, CircleAlert, PenLine, Star, ThumbsUp } from "lucide-react";
import { useId, useMemo, useRef, useState } from "react";
import { BodyPortal } from "@/components/product/BodyPortal";
import { Modal } from "@/components/ui/Modal";
import { SocialIcon } from "@/components/ui/SocialIcon";
import { StoreImage } from "@/components/ui/StoreImage";
import { BRAND } from "@/lib/constants";
import { revealFieldError } from "@/lib/field-error";
import { ratingSummary, type ProductReview } from "@/lib/reviews";
import { cn } from "@/lib/utils";
import { whatsappChatHref } from "@/lib/whatsapp";

/** Five stars, filled to the rating (supports halves for averages). */
export function Stars({ value, className, size = "h-4 w-4" }: { value: number; className?: string; size?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-0.5", className)} aria-label={`${value} out of 5 stars`} role="img">
      {[1, 2, 3, 4, 5].map((n) => {
        const fill = Math.max(0, Math.min(1, value - (n - 1)));
        return (
          <span key={n} className={cn("relative", size)}>
            <Star className={cn("absolute inset-0 text-gold/40", size)} strokeWidth={1.4} aria-hidden />
            <span className="absolute inset-0 overflow-hidden" style={{ width: `${fill * 100}%` }}>
              <Star className={cn("fill-gold text-gold", size)} strokeWidth={1.4} aria-hidden />
            </span>
          </span>
        );
      })}
    </span>
  );
}

const formatDate = (iso: string) =>
  new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" }).format(new Date(iso));

/**
 * Product page reviews: average and star breakdown, a strip of customer photos, filters (all /
 * with photos / by stars), review cards and "Write a review" (sent to DOGRI on WhatsApp or by
 * email, to be checked and published). Showcase reviews (private preview only) come from lib/reviews.
 */
export function ProductReviews({
  reviews,
  productTitle,
}: {
  reviews: ProductReview[];
  productTitle: string;
}) {
  const { average, count, counts } = ratingSummary(reviews);
  const [filter, setFilter] = useState<"all" | "photos" | 1 | 2 | 3 | 4 | 5>("all");
  const [photo, setPhoto] = useState<string | null>(null);
  const [writing, setWriting] = useState(false);
  const [helpful, setHelpful] = useState<Set<string>>(new Set());
  const photos = useMemo(() => reviews.flatMap((r) => (r.photos ?? []).map((url) => ({ url, id: r.id }))), [reviews]);
  const shown = reviews.filter((r) =>
    filter === "all" ? true : filter === "photos" ? (r.photos?.length ?? 0) > 0 : r.rating === filter
  );

  return (
    <section id="reviews" aria-labelledby="reviews-title" className="scroll-mt-28 border-t border-border py-12 md:py-16">
      <div className="container-premium">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4 md:mb-10">
          <h2 id="reviews-title" className="text-[22px] tracking-[0.03em] md:text-[26px]">
            Customer Reviews
          </h2>
          <button
            type="button"
            onClick={() => setWriting(true)}
            className="inline-flex h-11 items-center gap-2 rounded-full bg-terracotta px-6 text-[11px] font-bold uppercase tracking-[0.18em] text-white shadow-[0_12px_24px_-14px_rgba(122,26,21,0.8)] transition-colors hover:bg-terracotta-dark"
          >
            <PenLine className="h-4 w-4" strokeWidth={1.6} aria-hidden /> Write a review
          </button>
        </div>


        {count === 0 ? (
          <div className="rounded-2xl bg-sand/50 px-6 py-10 text-center">
            <Stars value={0} size="h-6 w-6" className="justify-center" />
            <p className="mt-4 text-[17px]">Be the first to review this piece</p>
            <p className="mt-1.5 text-[13px] text-muted">Tell others how it fits, feels and looks. Photos are welcome.</p>
          </div>
        ) : (
          <div className="grid gap-10 lg:grid-cols-[320px_minmax(0,1fr)] lg:gap-14">
            {/* Summary */}
            <div className="inset-card self-start rounded-2xl p-6">
              <div className="flex items-end gap-3">
                <span className="text-[44px] font-bold leading-none text-charcoal">{average.toFixed(1)}</span>
                <div className="pb-1">
                  <Stars value={average} size="h-[18px] w-[18px]" />
                  <p className="mt-1 text-[12px] text-muted">
                    Based on {count} {count === 1 ? "review" : "reviews"}
                  </p>
                </div>
              </div>
              <ul className="mt-6 space-y-2">
                {[5, 4, 3, 2, 1].map((n) => {
                  const c = counts[n - 1];
                  const on = filter === n;
                  return (
                    <li key={n}>
                      <button
                        type="button"
                        onClick={() => setFilter(on ? "all" : (n as 1 | 2 | 3 | 4 | 5))}
                        aria-pressed={on}
                        className={cn("grid w-full grid-cols-[2.25rem_1fr_1.75rem] items-center gap-2.5 text-[12px]", on ? "text-terracotta" : "text-charcoal/70 hover:text-charcoal")}
                      >
                        <span className="flex items-center gap-1">
                          {n} <Star className="h-3 w-3 fill-gold text-gold" aria-hidden />
                        </span>
                        <span className="h-2 overflow-hidden rounded-full bg-white">
                          <span
                            className={cn("block h-full rounded-full", on ? "bg-terracotta" : "bg-gold")}
                            style={{ width: `${count ? (c / count) * 100 : 0}%` }}
                          />
                        </span>
                        <span className="text-right tabular-nums">{c}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>

            <div className="min-w-0">
              {photos.length > 0 && (
                <div className="mb-7">
                  <p className="mb-3 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.2em] text-charcoal/60">
                    <Camera className="h-4 w-4" strokeWidth={1.5} aria-hidden /> Photos from customers
                  </p>
                  <div className="scrollbar-hide flex gap-2 overflow-x-auto">
                    {photos.map((p, i) => (
                      <button
                        key={`${p.url}-${i}`}
                        type="button"
                        onClick={() => setPhoto(p.url)}
                        aria-label={`Open customer photo ${i + 1}`}
                        className="img-skeleton relative h-24 w-20 shrink-0 overflow-hidden rounded-lg bg-sand transition-transform hover:-translate-y-0.5"
                      >
                        <StoreImage src={p.url} alt="" fill sizes="80px" className="img-fashion" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="mb-5 flex flex-wrap gap-2">
                {(["all", "photos"] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    aria-pressed={filter === f}
                    onClick={() => setFilter(f)}
                    className={cn(
                      "h-8 rounded-full border px-4 text-[11.5px] tracking-[0.04em] transition-colors",
                      filter === f ? "border-charcoal bg-charcoal font-bold text-ivory" : "border-charcoal/15 bg-white hover:border-charcoal"
                    )}
                  >
                    {f === "all" ? `All (${count})` : `With photos (${reviews.filter((r) => r.photos?.length).length})`}
                  </button>
                ))}
              </div>

              <ul className="divide-y divide-border border-y border-border">
                {shown.map((r) => (
                  <li key={r.id} className="py-6">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Stars value={r.rating} />
                      <span className="text-[11.5px] text-muted">{formatDate(r.date)}</span>
                    </div>
                    <p className="mt-2.5 text-[15px] text-charcoal">{r.title}</p>
                    <p className="mt-1.5 text-[13.5px] leading-relaxed text-charcoal/75">{r.text}</p>
                    {r.photos && r.photos.length > 0 && (
                      <div className="mt-3 flex gap-2">
                        {r.photos.map((url, i) => (
                          <button
                            key={`${url}-${i}`}
                            type="button"
                            onClick={() => setPhoto(url)}
                            aria-label="Open photo"
                            className="img-skeleton relative h-20 w-16 overflow-hidden rounded-md bg-sand"
                          >
                            <StoreImage src={url} alt="" fill sizes="64px" className="img-fashion" />
                          </button>
                        ))}
                      </div>
                    )}
                    <div className="mt-3.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[12px] text-charcoal/65">
                      <span className="font-bold text-charcoal">{r.name}</span>
                      <span>{r.city}</span>
                      {r.size && <span>Size bought: {r.size}</span>}
                      {r.verified ? (
                        <span className="inline-flex items-center gap-1 text-success">
                          <BadgeCheck className="h-3.5 w-3.5" aria-hidden /> Verified buyer
                        </span>
                      ) : null}
                      <button
                        type="button"
                        aria-pressed={helpful.has(r.id)}
                        onClick={() =>
                          setHelpful((cur) => {
                            const next = new Set(cur);
                            if (next.has(r.id)) next.delete(r.id);
                            else next.add(r.id);
                            return next;
                          })
                        }
                        className={cn("ml-auto inline-flex items-center gap-1.5 transition-colors", helpful.has(r.id) ? "text-terracotta" : "hover:text-charcoal")}
                      >
                        <ThumbsUp className={cn("h-3.5 w-3.5", helpful.has(r.id) && "fill-terracotta/20")} strokeWidth={1.6} aria-hidden />
                        Helpful
                      </button>
                    </div>
                  </li>
                ))}
                {shown.length === 0 && <li className="py-8 text-center text-[13px] text-muted">No reviews match this filter yet.</li>}
              </ul>
            </div>
          </div>
        )}
      </div>

      <BodyPortal>
        <Modal open={photo !== null} onClose={() => setPhoto(null)} title="Customer photo">
          {photo && (
            <div className="relative aspect-[3/4] w-full bg-sand">
              <StoreImage src={photo} alt="Customer photo" fill sizes="(max-width: 768px) 100vw, 700px" className="img-contain" />
            </div>
          )}
        </Modal>
        <Modal open={writing} onClose={() => setWriting(false)} title="Write a review">
          <WriteReview productTitle={productTitle} onDone={() => setWriting(false)} />
        </Modal>
      </BodyPortal>
    </section>
  );
}

/** Review form: rating, title, text, name and city; sent on WhatsApp (with photos) or by email. */
function WriteReview({ productTitle, onDone }: { productTitle: string; onDone: () => void }) {
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [text, setText] = useState("");
  const [name, setName] = useState("");
  const [city, setCity] = useState("");
  const [errors, setErrors] = useState<{ rating?: boolean; text?: boolean; name?: boolean }>({});
  const formRef = useRef<HTMLFormElement>(null);
  const uid = useId();

  const send = (via: "whatsapp" | "email") => {
    const next = { rating: rating === 0, text: text.trim().length < 10, name: name.trim().length < 2 };
    setErrors(next);
    if (next.rating || next.text || next.name) {
      requestAnimationFrame(() => {
        const target = next.rating
          ? formRef.current?.querySelector<HTMLElement>("[data-rating]")
          : formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]');
        revealFieldError(target);
      });
      return;
    }
    const message = `Review for ${productTitle}\nRating: ${rating}/5\n${text.trim()}\n— ${name.trim()}${city.trim() ? `, ${city.trim()}` : ""}${
      via === "whatsapp" ? "\n(I'll attach photos here)" : ""
    }`;
    const href =
      via === "whatsapp"
        ? whatsappChatHref(message)
        : `mailto:${BRAND.email}?subject=${encodeURIComponent(`Review: ${productTitle}`)}&body=${encodeURIComponent(message)}`;
    window.open(href, via === "whatsapp" ? "_blank" : "_self", "noopener");
    onDone();
  };

  const field = "w-full border border-border bg-white px-3 py-2.5 text-[14px] outline-none focus:border-charcoal";
  const err = (msg: string) => (
    <span role="alert" className="mt-1.5 flex items-center gap-1.5 text-[12px] font-semibold text-terracotta">
      <CircleAlert className="h-3.5 w-3.5" strokeWidth={2} aria-hidden /> {msg}
    </span>
  );

  return (
    <form ref={formRef} noValidate onSubmit={(e) => e.preventDefault()} className="space-y-4">
      <p className="text-[13px] text-muted">
        How was <b className="text-charcoal">{productTitle}</b>? We read every review and publish it after a quick check.
      </p>
      <div data-field>
        <p id={`${uid}-r`} className="mb-2 text-[11px] uppercase tracking-[0.2em] text-muted">
          Your rating
        </p>
        <div
          data-rating
          tabIndex={-1}
          role="radiogroup"
          aria-labelledby={`${uid}-r`}
          className={cn("inline-flex gap-1 rounded-lg p-1 outline-none", errors.rating && "bg-terracotta/[0.06] ring-1 ring-terracotta")}
          onMouseLeave={() => setHover(0)}
        >
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={rating === n}
              aria-label={`${n} star${n > 1 ? "s" : ""}`}
              onMouseEnter={() => setHover(n)}
              onClick={() => {
                setRating(n);
                setErrors((e) => ({ ...e, rating: false }));
              }}
              className="p-0.5 transition-transform hover:scale-110"
            >
              <Star className={cn("h-7 w-7", (hover || rating) >= n ? "fill-gold text-gold" : "text-gold/40")} strokeWidth={1.3} />
            </button>
          ))}
        </div>
        {errors.rating && err("Pick a star rating.")}
      </div>
      <label data-field className="block">
        <span className="mb-1.5 block text-[11px] uppercase tracking-[0.2em] text-muted">Your review</span>
        <textarea
          rows={4}
          value={text}
          aria-invalid={errors.text || undefined}
          onChange={(e) => {
            setText(e.target.value);
            if (errors.text) setErrors((x) => ({ ...x, text: false }));
          }}
          placeholder="Fit, fabric, colour, how it felt to wear…"
          className={cn(field, "resize-y")}
        />
        {errors.text && err("Write at least a line (10+ characters).")}
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label data-field className="block">
          <span className="mb-1.5 block text-[11px] uppercase tracking-[0.2em] text-muted">Name</span>
          <input
            value={name}
            aria-invalid={errors.name || undefined}
            onChange={(e) => {
              setName(e.target.value);
              if (errors.name) setErrors((x) => ({ ...x, name: false }));
            }}
            autoComplete="name"
            className={field}
          />
          {errors.name && err("Enter your name.")}
        </label>
        <label className="block">
          <span className="mb-1.5 block text-[11px] uppercase tracking-[0.2em] text-muted">City (optional)</span>
          <input value={city} onChange={(e) => setCity(e.target.value)} autoComplete="address-level2" className={field} />
        </label>
      </div>
      <div className="flex flex-wrap gap-2 pt-1">
        <button
          type="button"
          onClick={() => send("whatsapp")}
          className="inline-flex h-11 items-center gap-2 bg-terracotta px-5 text-[11px] font-bold uppercase tracking-[0.18em] text-white transition-colors hover:bg-terracotta-dark"
        >
          <SocialIcon name="whatsapp" className="h-4 w-4" /> Send on WhatsApp
        </button>
        <button
          type="button"
          onClick={() => send("email")}
          className="inline-flex h-11 items-center border border-charcoal/40 px-5 text-[11px] font-bold uppercase tracking-[0.18em] transition-colors hover:border-charcoal"
        >
          Send by email
        </button>
      </div>
      <p className="text-[11.5px] text-muted">Have photos? Send on WhatsApp and attach them in the chat.</p>
    </form>
  );
}
