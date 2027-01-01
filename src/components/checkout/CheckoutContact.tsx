"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { ApiError, api } from "@/lib/account-api";
import { MOBILE_ERROR, indianMobile } from "@/lib/mobile";
import { useAccountStore } from "@/store/account-store";
import type { Customer } from "@/types/account";
import { cn } from "@/lib/utils";
import { FloatInput } from "./fields";

const RESEND_SECONDS = 60;

export interface CheckoutContactHandle {
  /** Take the shopper to the email box (used when they press Pay before signing in). */
  focus: (message?: string) => void;
}

/**
 * Checkout "Contact": email → 6-digit code, right in the page. Orders belong to an account, so a
 * new email simply creates one. Once signed in it shows the email with a way to switch.
 */
export const CheckoutContact = forwardRef<CheckoutContactHandle>(function CheckoutContact(_props, ref) {
  const status = useAccountStore((s) => s.status);
  const customer = useAccountStore((s) => s.customer);
  const setSignedIn = useAccountStore((s) => s.setSignedIn);
  const signOut = useAccountStore((s) => s.signOut);
  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [wait, setWait] = useState(0);
  const emailRef = useRef<HTMLInputElement>(null);
  const phoneRef = useRef<HTMLInputElement>(null);
  const codeRef = useRef<HTMLInputElement>(null);

  useImperativeHandle(ref, () => ({
    focus: (message) => {
      if (message) setError(message);
      const el = step === "code" ? codeRef.current : emailRef.current;
      el?.scrollIntoView({ behavior: "smooth", block: "center" });
      window.setTimeout(() => el?.focus({ preventScroll: true }), 250);
    },
  }));

  useEffect(() => {
    if (wait <= 0) return;
    const id = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(id);
  }, [wait]);

  const sendCode = async () => {
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setError("Enter a valid email");
      emailRef.current?.focus();
      return;
    }
    if (phone.trim() && !indianMobile(phone)) {
      setPhoneError(MOBILE_ERROR);
      phoneRef.current?.focus();
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await api("POST", "/api/auth/request-code", { email: email.trim() });
      setStep("code");
      setCode("");
      setWait(RESEND_SECONDS);
      setTimeout(() => codeRef.current?.focus(), 50);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Couldn't send the code. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const verify = async (value = code) => {
    setBusy(true);
    setError(null);
    try {
      const data = await api<{ customer: Customer }>("POST", "/api/auth/verify-code", {
        email: email.trim(),
        code: value.trim(),
        phone: phone.trim() || undefined,
      });
      setSignedIn(data.customer);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "That code isn't right. Please try again.");
      codeRef.current?.focus();
    } finally {
      setBusy(false);
    }
  };

  const signedIn = status === "signed-in";

  return (
    <section aria-labelledby="co-contact">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 id="co-contact" className="text-[19px] font-semibold tracking-[-0.01em]">
          Contact
        </h2>
        {signedIn && (
          <button
            type="button"
            onClick={() => {
              void signOut();
              setStep("email");
              setCode("");
            }}
            className="text-[13px] text-terracotta underline underline-offset-4 hover:text-terracotta-dark"
          >
            Not you? Switch account
          </button>
        )}
      </div>

      {status === "loading" ? (
        <div className="h-[48px] animate-pulse rounded-[5px] bg-[#ededed]" aria-label="Checking your account" />
      ) : signedIn ? (
        <div className="flex items-center gap-3 rounded-md border border-[#dedede] bg-white px-3.5 py-3">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-terracotta text-[14px] font-semibold uppercase text-white" aria-hidden>
            {(customer?.name || customer?.email || "?").trim().charAt(0)}
          </span>
          <span className="min-w-0 flex-1">
            {customer?.name && <span className="block truncate text-[14px] font-medium leading-tight">{customer.name}</span>}
            <span className={cn("block truncate leading-tight", customer?.name ? "mt-0.5 text-[12.5px] text-[#707070]" : "text-[14px]")}>
              {customer?.email}
            </span>
          </span>
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-success/10 px-2 py-1 text-[11.5px] font-semibold text-success">
            <svg viewBox="0 0 12 12" className="h-3 w-3" aria-hidden>
              <path d="M2.5 6.2 5 8.6l4.6-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Signed in
          </span>
        </div>
      ) : step === "email" ? (
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            void sendCode();
          }}
        >
          <div className="flex gap-2">
            <FloatInput
              ref={emailRef}
              label="Email"
              type="email"
              autoComplete="email"
              inputMode="email"
              wrapClassName="min-w-0 flex-1"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (error) setError(null);
              }}
              error={error ?? undefined}
            />
            <button
              type="submit"
              disabled={busy || !email.trim()}
              className="h-[48px] shrink-0 rounded-[5px] bg-charcoal px-4 text-[13.5px] font-semibold text-white transition hover:bg-black disabled:cursor-not-allowed disabled:bg-[#d9d9d9]"
            >
              {busy ? "Sending…" : "Continue"}
            </button>
          </div>
          <FloatInput
            ref={phoneRef}
            label="WhatsApp number (optional)"
            type="tel"
            autoComplete="tel"
            inputMode="tel"
            maxLength={16}
            wrapClassName="mt-2.5"
            value={phone}
            onChange={(e) => {
              setPhone(e.target.value);
              if (phoneError) setPhoneError(null);
            }}
            error={phoneError ?? undefined}
          />
          <p className="mt-2 text-[12.5px] leading-relaxed text-[#707070]">
            We&apos;ll email you a 6-digit code to confirm it&apos;s you. With your number saved, it comes on
            WhatsApp too from your next sign-in. Your order and address are saved to your
            account — no password needed.
          </p>
        </form>
      ) : (
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            void verify();
          }}
        >
          <p className="mb-2.5 text-[13.5px]">
            Enter the code we sent to <span className="font-semibold">{email}</span>{" "}
            <button
              type="button"
              className="underline underline-offset-4 hover:text-terracotta"
              onClick={() => {
                setStep("email");
                setError(null);
              }}
            >
              Change
            </button>
          </p>
          <div className="flex gap-2">
            <FloatInput
              ref={codeRef}
              label="6-digit code"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              wrapClassName="min-w-0 flex-1"
              className="tracking-[0.4em]"
              value={code}
              onChange={(e) => {
                const next = e.target.value.replace(/\D/g, "").slice(0, 6);
                setCode(next);
                if (error) setError(null);
                // A full code (typed or pasted) signs in straight away.
                if (next.length === 6 && !busy) void verify(next);
              }}
              error={error ?? undefined}
            />
            <button
              type="submit"
              disabled={busy || code.length !== 6}
              className="h-[48px] shrink-0 rounded-[5px] bg-charcoal px-4 text-[13.5px] font-semibold text-white transition hover:bg-black disabled:cursor-not-allowed disabled:bg-[#d9d9d9]"
            >
              {busy ? "Checking…" : "Verify"}
            </button>
          </div>
          <p className="mt-2 text-[12.5px] text-[#707070]">
            Didn&apos;t get it? Check spam, or WhatsApp if your number is saved, or{" "}
            {wait > 0 ? (
              <span>resend in {wait}s</span>
            ) : (
              <button type="button" className="underline underline-offset-4" onClick={() => void sendCode()}>
                send a new code
              </button>
            )}
            .
          </p>
        </form>
      )}
    </section>
  );
});
