"use client";

import { useState } from "react";

export interface FooterNewsletterProps {
  heading: string;
  body: string;
  buttonLabel: string;
  placeholder: string;
}

export function FooterNewsletter({ heading, body, buttonLabel, placeholder }: FooterNewsletterProps) {
  const [email, setEmail] = useState("");
  const [done, setDone] = useState(false);

  return (
    <div id="newsletter" className="mt-4 max-w-md">
      {heading && <h2 className="text-[11px] font-bold uppercase tracking-[0.24em] text-terracotta">{heading}</h2>}
      {body && <p className="mt-1.5 text-[12.5px] leading-snug text-charcoal/80">{body}</p>}
      {done ? (
        <p role="status" className="mt-3 text-[13px] font-bold leading-snug text-charcoal">
          Thank you! Newsletter sign-ups open soon, and we&apos;ll be in touch.
        </p>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (email.trim()) setDone(true);
          }}
          className="mt-3 flex w-full border border-charcoal/25 bg-white transition-colors focus-within:border-terracotta"
        >
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={placeholder || "Enter your email"}
            aria-label="Email address"
            className="h-11 w-full min-w-0 flex-1 bg-transparent px-3.5 text-[16px] text-charcoal outline-none placeholder:text-charcoal/55 md:text-[13px] lg:h-10"
          />
          <button
            type="submit"
            className="h-11 shrink-0 bg-terracotta px-4 text-[11px] font-bold uppercase tracking-[0.16em] text-white transition-colors hover:bg-terracotta-dark lg:h-10"
          >
            {buttonLabel || "Subscribe"}
          </button>
        </form>
      )}
    </div>
  );
}
