"use client";

import { Check, CircleAlert, Clock, Link2, Mail, MapPin, MessageCircle, Phone, Truck } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { SocialIcon } from "@/components/ui/SocialIcon";
import { BRAND } from "@/lib/constants";
import { DELIVERY_PROMISE } from "@/lib/set-options";
import {
  courierEstimate,
  estimateDelivery,
  fetchCourierDelivery,
  formatDeliveryDate,
  PIN_PATTERN,
  type CourierDelivery,
  type DeliveryEstimate,
} from "@/lib/delivery";
import { revealFieldError } from "@/lib/field-error";
import { SUPPORT_HOURS_TEXT } from "@/lib/support-hours";
import { cn } from "@/lib/utils";
import { Spinner } from "@/components/ui/Loader";
import { whatsappChatHref } from "@/lib/whatsapp";

const PIN_KEY = "dogri-delivery-pin";

/**
 * "Check delivery date": the shopper types a PIN code and sees an estimated delivery window for
 * their area (zone table in lib/delivery). The last PIN is remembered on this device.
 */
const COURIER_WAIT_MS = 6000;

function cityName(value: string | null | undefined): string {
  return (value ?? "")
    .trim()
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function dayWord(n: number): string {
  return `${n} ${n === 1 ? "day" : "days"}`;
}

function deliveryMath(result: DeliveryEstimate, courier: CourierDelivery | null): string {
  const transit = courier?.serviceable ? (courier.daysAir ?? courier.daysSurface ?? null) : null;
  if (transit != null && courier?.estimatedDate) {
    const city = cityName(courier.city);
    return `1 day to pack + ${dayWord(transit)} in transit${city ? ` to ${city}` : ""}, with up to 2 days' buffer.`;
  }
  return `Usual delivery time for ${result.area === "your area" ? "your area" : result.area}: ${result.minDays}–${result.maxDays} days.`;
}

export function DeliveryCheck() {
  const [pin, setPin] = useState("");
  const [result, setResult] = useState<DeliveryEstimate | null>(null);
  const [courier, setCourier] = useState<CourierDelivery | null>(null);
  const [checking, setChecking] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const uid = useId();

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(PIN_KEY);
      if (saved && PIN_PATTERN.test(saved)) {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- restoring a per-device preference after mount
        setPin(saved);
        const estimate = estimateDelivery(saved);
        if (estimate) void askCourier(saved, estimate);
      }
    } catch {
      // Storage blocked: start empty.
    }
  }, []);

  async function askCourier(forPin: string, estimate: DeliveryEstimate) {
    setChecking(forPin);
    const info = await Promise.race([
      fetchCourierDelivery(forPin),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), COURIER_WAIT_MS)),
    ]);
    if (inputRef.current && inputRef.current.value !== forPin) {
      setChecking((current) => (current === forPin ? null : current));
      return;
    }
    setChecking(null);
    setCourier(info);
    setResult(info ? courierEstimate(info, estimate) : estimate);
  }

  const check = () => {
    const estimate = estimateDelivery(pin);
    setCourier(null);
    if (!estimate) {
      setError(true);
      setResult(null);
      revealFieldError(inputRef.current);
      return;
    }
    setError(false);
    setResult(null);
    void askCourier(pin, estimate);
    try {
      window.localStorage.setItem(PIN_KEY, pin);
    } catch {
      // Not remembered; fine.
    }
  };

  return (
    <section aria-labelledby={`${uid}-title`} className="relative overflow-hidden border border-border bg-white">
      <div className="flex items-center gap-2.5 px-4 pt-4">
        <Truck className="h-[18px] w-[18px] text-terracotta" strokeWidth={1.4} aria-hidden />
        <h2 id={`${uid}-title`} className="text-[11px] font-bold uppercase tracking-[0.2em] text-charcoal">
          Check delivery date
        </h2>
      </div>
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          check();
        }}
        className="px-4 pb-4 pt-3"
      >
        <div data-field className="flex h-12 items-stretch border border-charcoal/25 bg-ivory/40 focus-within:border-charcoal">
          <label htmlFor={`${uid}-pin`} className="sr-only">
            PIN code
          </label>
          <input
            ref={inputRef}
            id={`${uid}-pin`}
            inputMode="numeric"
            autoComplete="postal-code"
            maxLength={6}
            value={pin}
            aria-invalid={error || undefined}
            aria-describedby={error ? `${uid}-err` : undefined}
            onChange={(e) => {
              setPin(e.target.value.replace(/\D/g, "").slice(0, 6));
              if (error) setError(false);
            }}
            placeholder="Enter PIN code"
            className="min-w-0 flex-1 border-0 bg-transparent px-3.5 text-[14px] tracking-[0.08em] outline-none placeholder:tracking-normal placeholder:text-muted"
          />
          <button
            type="submit"
            className="shrink-0 px-5 text-[11px] font-bold uppercase tracking-[0.2em] text-terracotta underline-offset-4 transition-colors hover:underline"
          >
            Check
          </button>
        </div>
        {error && (
          <p id={`${uid}-err`} role="alert" className="mt-2 flex items-center gap-1.5 text-[12px] font-semibold text-terracotta">
            <CircleAlert className="h-3.5 w-3.5" strokeWidth={2} aria-hidden /> Enter a valid 6-digit PIN code.
          </p>
        )}
        {checking ? (
          <p role="status" className="mt-3 flex items-center gap-2 text-[13px] leading-snug text-charcoal">
            <Spinner className="h-4 w-4 shrink-0 text-terracotta" />
            <span>
              Checking delivery to <b>{checking}</b>…
            </span>
          </p>
        ) : result && courier && courier.serviceable === false ? (
          <p role="status" className="badge-pop mt-3 flex items-start gap-2 text-[13px] leading-snug text-charcoal">
            <CircleAlert className="mt-0.5 h-4 w-4 shrink-0 text-terracotta" strokeWidth={2} aria-hidden />
            <span>
              {courier.blockOrders
                ? <>Sorry, we can&apos;t deliver to <b>{result.pin}</b> yet.</>
                : <>Delivery to <b>{result.pin}</b> may take a few extra days. Pay online for this PIN code (no cash on delivery).</>}
            </span>
          </p>
        ) : result && (
          <p role="status" className="badge-pop mt-3 flex items-start gap-2 text-[13px] leading-snug text-charcoal">
            <Check className="mt-0.5 h-4 w-4 shrink-0 text-success" strokeWidth={2} aria-hidden />
            <span>
              Estimated delivery to <b>{result.pin}</b>
              {result.area !== "your area" && <> ({result.area})</>}:{" "}
              <b className="text-terracotta">
                {formatDeliveryDate(result.from)} – {formatDeliveryDate(result.to)}
              </b>
              <span className="mt-0.5 block text-[12px] text-charcoal/70">{deliveryMath(result, courier)}</span>
              {courier && courier.serviceable && (
                <span className="mt-0.5 block text-[12.5px] text-charcoal/70">
                  {courier.cod ? "Cash on delivery available." : "Pay online for this PIN code (no cash on delivery)."}
                </span>
              )}
            </span>
          </p>
        )}
      </form>
      <div className="flex items-start gap-3 border-t border-border bg-sand/50 px-4 py-3 text-[12.5px] leading-relaxed text-charcoal/75">
        <Clock className="mt-0.5 h-4 w-4 shrink-0 text-terracotta" strokeWidth={1.4} aria-hidden />
        <p>
          {DELIVERY_PROMISE}.{" "}
          <span className="italic text-charcoal/60">Shipping outside India? We ship worldwide; timelines are confirmed with your order.</span>
        </p>
      </div>
    </section>
  );
}

/**
 * "Need any help?" card on the block-printed sand frame: call and WhatsApp actions, customer care hours,
 * email and the store address.
 */
export function HelpCard({ productTitle }: { productTitle: string }) {
  const tel = `tel:${BRAND.phone.replace(/\s+/g, "")}`;
  const action =
    "inline-flex h-8 items-center justify-center gap-1.5 rounded-full px-3.5 text-[10.5px] font-bold uppercase tracking-[0.16em] transition-colors";
  return (
    <div className="print-frame print-booti rounded-[20px] p-2.5 sm:p-3">
      {/* Same pressed-in panel as the footer, compact: brand-red top, ivory details below. */}
      <div className="inset-panel inset-panel--soft overflow-hidden rounded-[14px] bg-ivory">
        <div className="print-booti flex flex-wrap items-center justify-between gap-x-4 gap-y-3 bg-wine px-5 py-4 text-ivory [--print-color:var(--ivory)] [--print-opacity:0.07]">
          <p className="leading-tight">
            <span className="block text-[15px]">Need any help?</span>
            <span className="mt-0.5 block text-[12px] text-ivory/75">Talk to our customer care team.</span>
          </p>
          <div className="flex gap-2">
            {/* Phones get a Call button; laptops (no calling) show the number to dial instead. */}
            <a
              href={tel}
              className={cn(action, "border border-ivory/55 text-ivory hover:bg-ivory hover:text-terracotta pointer-fine:hidden")}
            >
              <Phone className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden /> Call
            </a>
            <span
              className={cn(action, "hidden select-all whitespace-nowrap border border-ivory/55 tracking-[0.08em] text-ivory pointer-fine:inline-flex")}
              title="Our phone number"
            >
              <Phone className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden /> {BRAND.phone}
            </span>
            <a
              href={whatsappChatHref(`Hi ${BRAND.name}, I have a question about ${productTitle}`)}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(action, "bg-ivory text-terracotta hover:bg-white")}
            >
              <SocialIcon name="whatsapp" className="h-3.5 w-3.5 text-[#25D366]" /> Chat
              <span className="sr-only"> on WhatsApp (opens in a new tab)</span>
            </a>
          </div>
        </div>
        <div className="space-y-1.5 px-5 py-3.5 text-[12px] leading-relaxed text-charcoal/70">
          <p className="flex items-center gap-2">
            <Clock className="h-3.5 w-3.5 shrink-0 text-terracotta" strokeWidth={1.5} aria-hidden />
            {SUPPORT_HOURS_TEXT}
          </p>
          <p className="flex items-center gap-2">
            <Mail className="h-3.5 w-3.5 shrink-0 text-terracotta" strokeWidth={1.5} aria-hidden />
            <a href={`mailto:${BRAND.email}`} className="hover:text-terracotta">
              {BRAND.email}
            </a>
          </p>
          <p className="flex gap-2">
            <MapPin className="mt-[3px] h-3.5 w-3.5 shrink-0 text-terracotta" strokeWidth={1.5} aria-hidden />
            <span>{BRAND.address}</span>
          </p>
        </div>
      </div>
    </div>
  );
}

/** "Ask a question": the shopper writes it here and sends it on WhatsApp or by email. */
export function AskQuestion({ productTitle }: { productTitle: string }) {
  const [text, setText] = useState("");
  const [error, setError] = useState(false);
  const ref = useRef<HTMLTextAreaElement>(null);
  const uid = useId();
  const message = `Hi ${BRAND.name}, a question about ${productTitle}: ${text.trim()}`;
  const send = (via: "whatsapp" | "email") => {
    if (text.trim().length < 3) {
      setError(true);
      revealFieldError(ref.current);
      return;
    }
    const href =
      via === "whatsapp"
        ? whatsappChatHref(message)
        : `mailto:${BRAND.email}?subject=${encodeURIComponent(`Question: ${productTitle}`)}&body=${encodeURIComponent(message)}`;
    window.open(href, via === "whatsapp" ? "_blank" : "_self", "noopener");
  };
  return (
    <div className="space-y-3">
      <label htmlFor={`${uid}-q`} className="block text-[12.5px] text-charcoal/80">
        Ask about fit, fabric, colour or delivery. We usually reply within a working day.
      </label>
      <textarea
        ref={ref}
        id={`${uid}-q`}
        rows={3}
        value={text}
        aria-invalid={error || undefined}
        aria-describedby={error ? `${uid}-err` : undefined}
        onChange={(e) => {
          setText(e.target.value);
          if (error) setError(false);
        }}
        placeholder="Type your question"
        className="w-full resize-y border border-border bg-white px-3 py-2.5 text-[13px] outline-none focus:border-charcoal"
      />
      {error && (
        <p id={`${uid}-err`} role="alert" className="flex items-center gap-1.5 text-[12px] font-semibold text-terracotta">
          <CircleAlert className="h-3.5 w-3.5" strokeWidth={2} aria-hidden /> Please write your question first.
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => send("whatsapp")}
          className="inline-flex h-10 items-center gap-2 bg-terracotta px-4 text-[11px] font-bold uppercase tracking-[0.18em] text-white transition-colors hover:bg-terracotta-dark"
        >
          <MessageCircle className="h-4 w-4" strokeWidth={1.6} aria-hidden /> Send on WhatsApp
        </button>
        <button
          type="button"
          onClick={() => send("email")}
          className="inline-flex h-10 items-center gap-2 border border-charcoal/40 px-4 text-[11px] font-bold uppercase tracking-[0.18em] transition-colors hover:border-charcoal"
        >
          <Mail className="h-4 w-4" strokeWidth={1.4} aria-hidden /> Email
        </button>
      </div>
    </div>
  );
}

/** Filled "f" mark for the Facebook share button. */
function FacebookMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden className={className}>
      <path d="M13.5 22v-8h2.7l.4-3.2h-3.1V8.8c0-.9.3-1.6 1.6-1.6h1.7V4.4c-.3 0-1.3-.1-2.4-.1-2.4 0-4 1.5-4 4.1v2.4H7.7V14h2.7v8h3.1Z" />
    </svg>
  );
}

/**
 * Share the product: "Share" and four round icon buttons that fill with each brand's colour on
 * hover. Instagram has no web share link, so it opens the phone's share sheet (where Instagram
 * is listed) or, on desktop, copies the link to paste into Instagram.
 */
export function ShareRow({
  title,
  handle,
  compact = false,
  className,
}: {
  title: string;
  handle: string;
  /** Small icons beside the product title. */
  compact?: boolean;
  className?: string;
}) {
  const [note, setNote] = useState<string | null>(null);
  const url = () => `${window.location.origin}/products/${handle}`;
  const open = (href: string) => window.open(href, "_blank", "noopener,noreferrer,width=640,height=560");
  const flash = (text: string) => {
    setNote(text);
    window.setTimeout(() => setNote(null), 2200);
  };
  const copy = (text: string) =>
    navigator.clipboard
      ?.writeText(url())
      .then(() => flash(text))
      .catch(() => flash("Couldn't copy the link"));
  const shareInstagram = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title, url: url() });
        return;
      } catch {
        // Cancelled or blocked: fall back to copying.
      }
    }
    void copy("Link copied. Paste it in Instagram");
  };
  const button = cn(
    compact ? "h-8 w-8" : "h-10 w-10",
    "group grid place-items-center rounded-full border border-charcoal/15 bg-white text-charcoal/75 shadow-[0_6px_14px_-10px_rgba(46,36,34,0.5)] transition-all duration-300 hover:-translate-y-0.5 hover:border-transparent hover:text-white"
  );
  const icon = compact ? "h-[15px] w-[15px]" : "h-[18px] w-[18px]";
  return (
    <div className={cn("relative flex flex-wrap items-center", compact ? "gap-2" : "gap-3", className)}>
      <span className={cn("mr-1 font-bold uppercase text-charcoal/60", compact ? "text-[10px] tracking-[0.2em]" : "text-[11px] tracking-[0.22em]")}>
        Share
      </span>
      <button
        type="button"
        aria-label="Share on Facebook"
        className={cn(button, "hover:bg-[#1877F2]")}
        onClick={() => open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url())}`)}
      >
        <FacebookMark className={icon} />
      </button>
      <button
        type="button"
        aria-label="Share on Instagram"
        className={cn(button, "hover:bg-[linear-gradient(45deg,#f9a83a,#e1306c_50%,#833ab4)]")}
        onClick={() => void shareInstagram()}
      >
        <SocialIcon name="instagram" className={icon} />
      </button>
      <button
        type="button"
        aria-label="Share on WhatsApp"
        className={cn(button, "hover:bg-[#25D366]")}
        onClick={() => open(`https://wa.me/?text=${encodeURIComponent(`${title} ${url()}`)}`)}
      >
        <SocialIcon name="whatsapp" className={icon} />
      </button>
      <button type="button" aria-label="Copy link" className={cn(button, "hover:bg-charcoal")} onClick={() => void copy("Link copied")}>
        <Link2 className={icon} strokeWidth={1.6} aria-hidden />
      </button>
      <span
        role="status"
        className={cn(
          "flex items-center gap-1.5 whitespace-nowrap text-[12px] text-success transition-opacity",
          compact && "absolute right-0 top-full mt-1.5",
          note ? "opacity-100" : "opacity-0"
        )}
      >
        {note && <Check className="h-3.5 w-3.5" aria-hidden />}
        {note}
      </span>
    </div>
  );
}
