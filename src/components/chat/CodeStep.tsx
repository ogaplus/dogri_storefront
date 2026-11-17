"use client";

import { useEffect, useState } from "react";
import { ApiError } from "./api";
import { Field, FormError, LinkButton, PrimaryButton, inputClass } from "./fields";
import { requestCode, verifyCode } from "./support-client";

const RESEND_SECONDS = 60;

/** Second half of the email-code sign-in: the 6-digit code that was emailed. */
export function CodeStep({
  email,
  name,
  submitLabel = "Verify and continue",
  onVerified,
  onChangeEmail,
}: {
  email: string;
  name?: string;
  submitLabel?: string;
  onVerified: () => void;
  onChangeEmail: () => void;
}) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [wait, setWait] = useState(RESEND_SECONDS);

  useEffect(() => {
    if (wait <= 0) return;
    const id = window.setTimeout(() => setWait((w) => w - 1), 1000);
    return () => window.clearTimeout(id);
  }, [wait]);

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      await verifyCode(email, code.trim(), name);
      onVerified();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "That code isn't right. Please try again.");
      setBusy(false);
    }
  };

  const resend = async () => {
    setError(null);
    try {
      await requestCode(email);
      setWait(RESEND_SECONDS);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Couldn't send a new code. Please try again.");
    }
  };

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <p className="text-[13px] leading-relaxed">
        We emailed a 6-digit code to <span className="font-bold break-all">{email}</span>.{" "}
        <LinkButton onClick={onChangeEmail}>Change email</LinkButton>
      </p>
      <Field label="6-digit code">
        <input
          data-autofocus
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]{6}"
          maxLength={6}
          required
          value={code}
          onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))}
          className={`${inputClass} tracking-[0.5em]`}
        />
      </Field>
      <FormError message={error} />
      <PrimaryButton type="submit" disabled={busy || code.length !== 6}>
        {busy ? "Checking…" : submitLabel}
      </PrimaryButton>
      <p className="text-[12px] text-muted">
        Didn&apos;t get it? Check spam, or{" "}
        {wait > 0 ? (
          <span>resend in {wait}s</span>
        ) : (
          <LinkButton onClick={() => void resend()}>send a new code</LinkButton>
        )}
        .
      </p>
    </form>
  );
}
