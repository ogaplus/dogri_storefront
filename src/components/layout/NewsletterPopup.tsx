"use client";

import { CircleAlert, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { SocialIcon } from "@/components/ui/SocialIcon";
import { StoreImage } from "@/components/ui/StoreImage";
import { BRAND } from "@/lib/constants";
import { revealFieldError } from "@/lib/field-error";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import { cn } from "@/lib/utils";
import { whatsappChatHref } from "@/lib/whatsapp";

const KEY = "dogri-newsletter-popup";
/** How long after landing the popup appears. */
const DELAY_MS = 3000;
/** After a close, wait this long before showing it again; after a sign-up, never again. */
const SNOOZE_DAYS = 7;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Pages where an interruption would get in the way of buying or signing in. */
const QUIET = ["/checkout", "/cart", "/account"];

/**
 * Email sign-up popup ("Stay updated on exclusive offers"), shown once a few seconds after a
 * visitor lands: photo on one side, the form on the other. Closing snoozes it for a week; a
 * sign-up hides it for good. DOGRI has no newsletter provider yet, so the form says sign-ups open
 * soon (as the homepage block does), and WhatsApp updates work right away.
 * TODO(dogri): send the email to the newsletter provider once chosen.
 */
export function NewsletterPopup({ images }: { images: string[] }) {
  const pathname = usePathname();
  const reduce = useReducedMotion();
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [error, setError] = useState(false);
  const [done, setDone] = useState(false);
  const [slide, setSlide] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const quiet = QUIET.some((p) => pathname.startsWith(p));

  useEffect(() => {
    if (quiet) return;
    let state: { until?: number; joined?: boolean } = {};
    try {
      state = JSON.parse(window.localStorage.getItem(KEY) ?? "{}");
    } catch {
      // Storage blocked: show once this visit.
    }
    if (state.joined || (state.until && state.until > Date.now())) return;
    const id = window.setTimeout(() => {
      returnFocus.current = document.activeElement as HTMLElement | null;
      setOpen(true);
    }, DELAY_MS);
    return () => window.clearTimeout(id);
    // Decided once per visit, on the first page that allows it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const remember = (value: { until?: number; joined?: boolean }) => {
    try {
      window.localStorage.setItem(KEY, JSON.stringify(value));
    } catch {
      // Not remembered; fine.
    }
  };

  const close = () => {
    setOpen(false);
    if (!done) remember({ until: Date.now() + SNOOZE_DAYS * 86_400_000 });
    returnFocus.current?.focus?.();
  };

  useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => inputRef.current?.focus({ preventScroll: true }), 350);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    document.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(t);
      document.removeEventListener("keydown", onKey);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Photo carousel: next photo every few seconds while open (still with reduce motion).
  useEffect(() => {
    if (!open || reduce || images.length < 2) return;
    const id = window.setInterval(() => setSlide((i) => (i + 1) % images.length), 3800);
    return () => window.clearInterval(id);
  }, [open, reduce, images.length]);

  const submit = () => {
    if (!EMAIL.test(email.trim())) {
      setError(true);
      revealFieldError(inputRef.current);
      return;
    }
    setDone(true);
    remember({ joined: true });
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[80] grid place-items-center p-4"
          initial={reduce ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
        >
          <button type="button" aria-label="Close" tabIndex={-1} onClick={close} className="absolute inset-0 bg-charcoal/55 backdrop-blur-[2px]" />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="newsletter-popup-title"
            className="relative grid w-full max-w-[860px] overflow-hidden rounded-[22px] bg-ivory shadow-[0_40px_90px_-30px_rgba(46,36,34,0.7)] md:grid-cols-[1.05fr_1fr]"
            initial={reduce ? false : { opacity: 0, y: 24, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.98 }}
            transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          >
            <button
              type="button"
              onClick={close}
              aria-label="Close"
              className="absolute right-3 top-3 z-10 grid h-9 w-9 place-items-center rounded-full bg-ivory/90 text-charcoal shadow-sm transition-colors hover:bg-white md:bg-charcoal/25 md:text-white md:hover:bg-charcoal/45"
            >
              <X className="h-5 w-5" strokeWidth={1.6} />
            </button>

            <div className="print-booti order-2 flex flex-col justify-center px-7 py-9 text-center [--print-opacity:0.05] sm:px-10 md:order-1 md:py-12">
              {done ? (
                <div role="status">
                  <p id="newsletter-popup-title" className="text-[22px] uppercase leading-tight tracking-[0.06em] md:text-[26px]">
                    Thank you!
                  </p>
                  <p className="mx-auto mt-3 max-w-xs text-[14px] leading-relaxed text-charcoal/75">
                    Email sign-ups open very soon and you&apos;ll be first to hear. For offers right now, join us on WhatsApp.
                  </p>
                </div>
              ) : (
                <>
                  <p className="label-caps mb-3 text-[11px] text-terracotta">The {BRAND.name} list</p>
                  <h2 id="newsletter-popup-title" className="text-[22px] font-bold uppercase leading-[1.2] tracking-[0.04em] md:text-[26px]">
                    Stay updated on exclusive offers from {BRAND.name}
                  </h2>
                  <p className="mx-auto mt-3 max-w-sm text-[14px] leading-relaxed text-charcoal/75">
                    New launches, festive edits and members-first offers. No spam, ever.
                  </p>
                  <form
                    noValidate
                    onSubmit={(e) => {
                      e.preventDefault();
                      submit();
                    }}
                    className="mt-7 space-y-3 text-left"
                  >
                    <label data-field className="block">
                      <span className="sr-only">Email address</span>
                      <input
                        ref={inputRef}
                        type="email"
                        autoComplete="email"
                        value={email}
                        aria-invalid={error || undefined}
                        aria-describedby={error ? "newsletter-popup-err" : undefined}
                        onChange={(e) => {
                          setEmail(e.target.value);
                          if (error) setError(false);
                        }}
                        placeholder="Your email"
                        className="h-12 w-full rounded-xl border border-charcoal/20 bg-white px-4 text-[15px] outline-none placeholder:text-muted"
                      />
                      {error && (
                        <span id="newsletter-popup-err" role="alert" className="mt-1.5 flex items-center gap-1.5 text-[12px] font-semibold text-terracotta">
                          <CircleAlert className="h-3.5 w-3.5" strokeWidth={2} aria-hidden /> Enter a valid email address.
                        </span>
                      )}
                    </label>
                    <button
                      type="submit"
                      className="h-12 w-full rounded-xl bg-terracotta text-[12px] font-bold uppercase tracking-[0.22em] text-white shadow-[0_14px_28px_-16px_rgba(122,26,21,0.9)] transition-colors hover:bg-terracotta-dark"
                    >
                      Subscribe
                    </button>
                  </form>
                </>
              )}
              <div className="mt-5 flex items-center justify-center gap-3 text-[12px] text-charcoal/60">
                <span className="h-px w-8 bg-border" />
                or
                <span className="h-px w-8 bg-border" />
              </div>
              <a
                href={whatsappChatHref(`Hi ${BRAND.name}, please add me to your offers and new-launch updates.`)}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => remember({ joined: true })}
                className="mx-auto mt-4 inline-flex items-center gap-2 rounded-full border border-[#25D366]/50 bg-white px-5 py-2.5 text-[11.5px] font-bold uppercase tracking-[0.16em] text-charcoal transition-colors hover:bg-[#25D366] hover:text-white"
              >
                <SocialIcon name="whatsapp" className="h-4 w-4 text-[#25D366]" /> Get updates on WhatsApp
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            </div>

            <div className="relative order-1 h-52 overflow-hidden bg-sand sm:h-64 md:order-2 md:h-auto md:min-h-[460px]">
              {images.map((url, i) => (
                <div
                  key={url}
                  aria-hidden={i !== slide}
                  className={cn(
                    "absolute inset-0 transition-opacity duration-[1100ms] ease-out",
                    i === slide ? "opacity-100" : "opacity-0"
                  )}
                >
                  <StoreImage
                    src={url}
                    alt=""
                    fill
                    priority={i === 0}
                    sizes="(max-width: 767px) 100vw, 430px"
                    className={cn("img-fashion object-cover", i === slide && !reduce && "popup-kenburns")}
                  />
                </div>
              ))}
              <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-charcoal/55 via-charcoal/5 to-transparent" />
              <div className="absolute bottom-5 left-5 right-5 text-ivory">
                <span className="block text-[11px] uppercase tracking-[0.24em] text-ivory/80">Handcrafted in Jaipur</span>
                <span className="mt-1 block text-[20px] leading-tight">Ready to ship, festive ready</span>
                {images.length > 1 && (
                  <div className="mt-3 flex gap-1.5" role="group" aria-label="Photos">
                    {images.map((url, i) => (
                      <button
                        key={url}
                        type="button"
                        aria-label={`Show photo ${i + 1}`}
                        aria-current={i === slide}
                        onClick={() => setSlide(i)}
                        className={cn("h-1.5 rounded-full transition-all duration-500", i === slide ? "w-6 bg-ivory" : "w-1.5 bg-ivory/50 hover:bg-ivory/80")}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
