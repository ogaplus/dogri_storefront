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
    <div
      id="newsletter"
      className="border-t border-white/20 pt-6 md:border-t-0 md:pt-0 lg:border-t lg:pt-6"
    >
      {heading && <h2 className="text-[12px] font-bold uppercase tracking-[0.24em] text-white">{heading}</h2>}
      {body && <p className="mt-1.5 max-w-sm text-[13px] leading-relaxed text-white/85">{body}</p>}
      {done ? (
        <p role="status" className="mt-3.5 max-w-sm text-[13px] font-bold leading-relaxed text-white">
          Thank you! Newsletter sign-ups open soon, and we&apos;ll be in touch.
        </p>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (email.trim()) setDone(true);
          }}
          className="mt-3.5 flex w-full max-w-sm border lg:flex-col xl:flex-row border-white/45 transition-colors focus-within:border-white"
        >
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={placeholder || "Enter your email"}
            aria-label="Email address"
            className="h-11 w-full min-w-0 flex-1 bg-transparent lg:flex-none xl:flex-1 px-4 text-[16px] text-white outline-none placeholder:text-white/75 md:text-[13.5px]"
          />
          <button
            type="submit"
            className="h-11 shrink-0 bg-white px-5 text-[11px] font-bold uppercase tracking-[0.16em] text-[#8b2c28] transition-colors hover:bg-ivory"
          >
            {buttonLabel || "Subscribe"}
          </button>
        </form>
      )}
    </div>
  );
}
