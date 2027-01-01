"use client";

import { useEffect, useRef, useState } from "react";
import { btnPrimary, fieldInput, fieldLabel } from "@/components/commerce/ui";
import { ApiError, api } from "@/lib/account-api";
import { useAccountStore } from "@/store/account-store";
import type { Customer } from "@/types/account";
import { revealFieldError } from "@/lib/field-error";
import { MOBILE_ERROR, indianMobile } from "@/lib/mobile";

const RESEND_SECONDS = 60;

/**
 * Email-code sign-in. New customers get an account automatically the first time they verify.
 */
export function SignInForm({
  title = "Sign in",
  subtitle = "Enter your email and we'll send you a 6-digit code. New here? Your account is created automatically.",
  onSignedIn,
}: {
  title?: string;
  subtitle?: string;
  onSignedIn?: (customer: Customer) => void;
}) {
  const setSignedIn = useAccountStore((s) => s.setSignedIn);
  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [wait, setWait] = useState(0);
  const codeRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const phoneRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (wait <= 0) return;
    const id = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(id);
  }, [wait]);

  const sendCode = async () => {
    if (phone.trim() && !indianMobile(phone)) {
      setPhoneError(MOBILE_ERROR);
      requestAnimationFrame(() => revealFieldError(phoneRef.current));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await api("POST", "/api/auth/request-code", { email: email.trim() });
      setStep("code");
      setWait(RESEND_SECONDS);
      setTimeout(() => codeRef.current?.focus(), 50);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Couldn't send the code. Please try again.");
      requestAnimationFrame(() => revealFieldError(emailRef.current));
    } finally {
      setBusy(false);
    }
  };

  const verify = async () => {
    setBusy(true);
    setError(null);
    try {
      const data = await api<{ customer: Customer }>("POST", "/api/auth/verify-code", {
        email: email.trim(),
        code: code.trim(),
        name: name.trim() || undefined,
        phone: phone.trim() || undefined,
      });
      setSignedIn(data.customer);
      onSignedIn?.(data.customer);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "That code isn't right. Please try again.");
      requestAnimationFrame(() => revealFieldError(codeRef.current));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-md">
      <h2 className="mb-2 font-serif text-[20px] tracking-[0.04em] md:text-[22px]">{title}</h2>
      <p className="mb-6 text-[13px] leading-relaxed text-muted">{subtitle}</p>

      {step === "email" ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendCode();
          }}
          className="space-y-4"
        >
          <label className="block">
            <span className={fieldLabel}>Email</span>
            <input
              ref={emailRef}
              type="email"
              required
              autoComplete="email"
              aria-invalid={error ? true : undefined}
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (error) setError(null);
              }}
              placeholder="you@example.com"
              className={fieldInput}
            />
          </label>
          {error && (
            <p className="text-[13px] text-terracotta" role="alert">
              {error}
            </p>
          )}
          <label className="block">
            <span className={fieldLabel}>WhatsApp number (optional)</span>
            <input
              ref={phoneRef}
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              maxLength={16}
              aria-invalid={phoneError ? true : undefined}
              value={phone}
              onChange={(e) => {
                setPhone(e.target.value);
                if (phoneError) setPhoneError(null);
              }}
              placeholder="98765 43210"
              className={fieldInput}
            />
            <span className="mt-1.5 block text-[11.5px] text-muted">
              Save it once, and from your next sign-in the code comes on WhatsApp too.
            </span>
          </label>
          {phoneError && (
            <p className="text-[13px] text-terracotta" role="alert">
              {phoneError}
            </p>
          )}
          <button type="submit" className={`${btnPrimary} h-12 w-full`} disabled={busy || !email.trim()}>
            {busy ? "Sending…" : "Send code"}
          </button>
        </form>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void verify();
          }}
          className="space-y-4"
        >
          <p className="text-[13px]">
            We sent a code to <span className="font-bold">{email}</span>.{" "}
            <button
              type="button"
              className="underline underline-offset-4"
              onClick={() => {
                setStep("email");
                setCode("");
                setError(null);
              }}
            >
              Change
            </button>
          </p>
          <label className="block">
            <span className={fieldLabel}>6-digit code</span>
            <input
              ref={codeRef}
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              maxLength={6}
              required
              aria-invalid={error ? true : undefined}
              value={code}
              onChange={(e) => {
                setCode(e.target.value.replace(/\D/g, ""));
                if (error) setError(null);
              }}
              className="w-full border border-border bg-white px-3 py-3 text-[20px] tracking-[0.5em] outline-none transition-colors focus:border-terracotta"
            />
          </label>
          <label className="block">
            <span className={fieldLabel}>Your name (optional)</span>
            <input
              autoComplete="name"
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={fieldInput}
            />
          </label>
          {error && (
            <p className="text-[13px] text-terracotta" role="alert">
              {error}
            </p>
          )}
          <button type="submit" className={`${btnPrimary} h-12 w-full`} disabled={busy || code.length !== 6}>
            {busy ? "Checking…" : "Verify & continue"}
          </button>
          <p className="text-[11.5px] text-muted">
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
    </div>
  );
}
