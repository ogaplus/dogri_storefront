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
    <section id="newsletter" data-tone="ivory" data-keep-bg className="print-booti bg-[var(--paper)] py-14 md:py-20 [--print-opacity:0.12]">
      <div className="container-premium">
        <FadeIn className="mx-auto max-w-xl text-center">
          {heading && <h2 className="font-serif text-[18px] uppercase tracking-[0.14em] md:text-[22px]">{heading}</h2>}
          {body && <p className="mx-auto mt-3 max-w-md text-[13px] leading-relaxed text-charcoal/80 md:text-[14px]">{body}</p>}
          {done ? (
            <p className="mt-8 text-[14px] text-terracotta" role="status">
              Thank you! Newsletter sign-ups open soon, and we&apos;ll be in touch.
            </p>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (email.trim()) setDone(true);
              }}
              className="mt-8 flex flex-col gap-3 sm:flex-row sm:gap-0"
            >
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={placeholder || "Enter your email"}
                aria-label="Email address"
                className="h-11 w-full border border-border sm:w-auto sm:flex-1 bg-ivory px-4 text-[13px] outline-none transition-colors placeholder:text-muted focus:border-terracotta"
              />
              <button
                type="submit"
                className="h-11 bg-terracotta px-8 text-[11px] uppercase tracking-[0.2em] text-ivory transition-colors hover:bg-terracotta-dark"
              >
                {buttonLabel || "Subscribe"}
              </button>
            </form>
          )}
        </FadeIn>
      </div>
    </section>
  );
}
