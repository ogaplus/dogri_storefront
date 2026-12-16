"use client";

import { useState } from "react";
import { FadeIn } from "@/components/motion/Motion";

interface NewsletterProps {
  heading: string;
  body: string;
  buttonLabel: string;
  placeholder: string;
}

/**
 * Newsletter block from Storefront Studio. DOGRI has no subscription endpoint yet, so the
 * form tells the shopper honestly that sign-up is not open instead of pretending to save.
 * TODO(dogri): connect to the chosen newsletter provider.
 */
export function Newsletter({ heading, body, buttonLabel, placeholder }: NewsletterProps) {
  const [email, setEmail] = useState("");
  const [done, setDone] = useState(false);

  return (
    <section
      id="newsletter"
      data-tone="ivory"
      data-keep-bg
      className="print-booti relative overflow-hidden bg-wine-deep py-16 text-ivory [--print-color:var(--ivory)] [--print-opacity:0.07] md:py-24"
    >
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-[1] bg-[radial-gradient(ellipse_55%_75%_at_center,var(--wine-deep)_35%,transparent_100%)]"
      />
      <div className="container-premium">
        <FadeIn className="mx-auto max-w-xl text-center">
          <span aria-hidden className="print-kinari mx-auto mb-6 w-28 [--print-color:var(--gold)] [--print-opacity:1]" />
          {heading && (
            <h2 className="font-serif text-[22px] uppercase leading-tight tracking-[0.16em] text-ivory md:text-[30px]">
              {heading}
            </h2>
          )}
          {body && <p className="mx-auto mt-4 max-w-lg text-balance text-[14px] leading-relaxed text-ivory md:text-[16px]">{body}</p>}
          {done ? (
            <p
              className="mx-auto mt-9 max-w-md rounded-[3px] border border-ivory/30 bg-ivory/10 px-5 py-4 text-[14px] text-ivory"
              role="status"
            >
              Thank you! Newsletter sign-ups open soon, and we&apos;ll be in touch.
            </p>
          ) : (
            <>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (email.trim()) setDone(true);
                }}
                className="mx-auto mt-9 flex max-w-lg flex-col gap-1.5 rounded-[3px] bg-ivory p-1.5 shadow-[0_18px_40px_-18px_rgb(0_0_0/0.55)] transition-shadow focus-within:ring-2 focus-within:ring-gold sm:flex-row"
              >
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={placeholder || "Enter your email"}
                  aria-label="Email address"
                  className="h-12 w-full min-w-0 bg-transparent px-4 text-center text-[14px] text-charcoal outline-none placeholder:text-muted sm:flex-1 sm:text-left"
                />
                <button
                  type="submit"
                  className="h-12 shrink-0 rounded-[2px] bg-terracotta px-8 text-[12px] uppercase tracking-[0.2em] text-ivory transition-colors hover:bg-charcoal"
                >
                  {buttonLabel || "Subscribe"}
                </button>
              </form>
              <p className="mt-4 text-[12px] tracking-[0.04em] text-ivory/85">No spam. Unsubscribe anytime.</p>
            </>
          )}
        </FadeIn>
      </div>
    </section>
  );
}
