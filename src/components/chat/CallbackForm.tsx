"use client";

import { CheckCircle2, Loader2 } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { buildHandoffSummary, withSummary } from "@/lib/chat/summary";
import { SUPPORT_LIMITS } from "@/lib/chat/types";
import { SUPPORT_HOURS_TEXT, type SupportStatus } from "@/lib/support-hours";
import { revealFieldError } from "@/lib/field-error";
import { useChatStore } from "@/store/chat-store";
import { ApiError } from "./api";
import { CodeStep } from "./CodeStep";
import { Field, FormError, PrimaryButton, inputClass } from "./fields";
import { loadSession, requestCode, sendTeamMessage } from "./support-client";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Digits only, optional leading +. */
function cleanPhone(value: string): string {
  return value.replace(/[\s().-]/g, "");
}

const PHONE_RE = /^\+?[0-9]{8,15}$/;

/**
 * Out of hours: leave a name, phone and message. The API needs a signed-in customer, so this is
 * form, then email code (skipped when already signed in), then the request goes to the team's inbox.
 */
export function CallbackForm({
  status,
  onOpenThread,
  onBackToChat,
}: {
  status: SupportStatus | null;
  onOpenThread: () => void;
  onBackToChat: () => void;
}) {
  const pathname = usePathname();
  const support = useChatStore((s) => s.support);
  const botMessages = useChatStore((s) => s.messages);
  const summarySent = useChatStore((s) => s.summarySent);
  const markSummarySent = useChatStore((s) => s.markSummarySent);

  const [phase, setPhase] = useState<"form" | "code" | "sent">("form");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [badField, setBadField] = useState<"name" | "phone" | "email" | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (support.status === "idle") void loadSession();
  }, [support.status]);

  const signedIn = support.status === "ready";
  const checking = support.status === "idle" || support.status === "checking";

  const deliver = async (): Promise<boolean> => {
    const summary = !summarySent && botMessages.length > 0 ? buildHandoffSummary(botMessages, pathname, 700) : "";
    const request = `Callback request — ${name.trim()}, ${cleanPhone(phone)}, ${message.trim() || "no message"}`;
    const result = await sendTeamMessage(withSummary(request, summary, SUPPORT_LIMITS.message));
    if (!result.ok) {
      setError(result.error ?? "Couldn't send your request. Please try again.");
      return false;
    }
    if (summary) markSummarySent();
    setPhase("sent");
    return true;
  };

  const submit = async () => {
    setError(null);
    setBadField(null);
    const fail = (field: "name" | "phone" | "email", message: string) => {
      setError(message);
      setBadField(field);
      requestAnimationFrame(() => revealFieldError(formRef.current?.querySelector<HTMLElement>(`[name="${field}"]`)));
    };
    if (name.trim().length < 2) return fail("name", "Please enter your name.");
    if (!PHONE_RE.test(cleanPhone(phone))) return fail("phone", "Please enter a phone number we can call, with 8 to 15 digits.");
    if (!signedIn && !EMAIL_RE.test(email.trim())) return fail("email", "Please enter a valid email address.");

    setBusy(true);
    try {
      if (signedIn) {
        await deliver();
      } else {
        await requestCode(email.trim());
        setPhase("code");
      }
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  if (phase === "sent") {
    return (
      <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-6">
        <CheckCircle2 className="h-9 w-9 text-success" aria-hidden />
        <h2 data-autofocus tabIndex={-1} className="mt-3 font-serif text-[22px] leading-tight outline-none">
          Request sent
        </h2>
        <p className="mt-2 text-[14px] leading-relaxed">
          {status && !status.open && status.opensLabelLong
            ? `Our team will see it when they're back, ${status.opensLabelLong}.`
            : "Our team has your request."}{" "}
          We&apos;ll reply by email{support.customer?.email ? ` to ${support.customer.email}` : ""} and here in chat.
        </p>
        <div className="mt-6 space-y-2.5">
          <button
            type="button"
            onClick={onOpenThread}
            className="label-caps w-full rounded-full border border-terracotta px-4 py-3 text-[12px] text-terracotta transition-colors hover:bg-terracotta hover:text-ivory"
          >
            View the conversation
          </button>
          <button
            type="button"
            onClick={onBackToChat}
            className="label-caps w-full rounded-full border border-border bg-white px-4 py-3 text-[12px] transition-colors hover:border-terracotta"
          >
            Back to chat
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-5">
      <h2 tabIndex={-1} className="font-serif text-[22px] leading-tight outline-none">
        Leave a message
      </h2>
      <p className="mb-5 mt-2 text-[13px] leading-relaxed text-muted">
        Our team is available {SUPPORT_HOURS_TEXT}. Tell us how to reach you and we&apos;ll get back to you when
        we&apos;re in.
      </p>

      {checking ? (
        <p className="flex items-center gap-2 text-[13px] text-muted" role="status">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          One moment…
        </p>
      ) : phase === "code" ? (
        <CodeStep
          email={email.trim()}
          name={name.trim()}
          submitLabel="Verify and send request"
          onVerified={() => {
            setError(null);
            void deliver().then((ok) => {
              // Signed in but not sent: back to the form, where the next try sends directly.
              if (!ok) setPhase("form");
            });
          }}
          onChangeEmail={() => {
            setPhase("form");
            setError(null);
          }}
        />
      ) : (
        <form
          ref={formRef}
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
        >
          <Field label="Your name">
            <input
              data-autofocus
              required
              autoComplete="name"
              maxLength={80}
              name="name"
              aria-invalid={badField === "name" || undefined}
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                if (badField === "name") setBadField(null);
              }}
              className={inputClass}
            />
          </Field>
          <Field label="Phone number" hint="We'll call or WhatsApp you on this number.">
            <input
              required
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              maxLength={20}
              name="phone"
              aria-invalid={badField === "phone" || undefined}
              value={phone}
              onChange={(event) => {
                setPhone(event.target.value);
                if (badField === "phone") setBadField(null);
              }}
              placeholder="+91 98765 43210"
              className={inputClass}
            />
          </Field>
          {signedIn ? (
            <p className="text-[13px] text-muted">
              We&apos;ll reply to <span className="font-bold text-charcoal break-all">{support.customer?.email}</span>.
            </p>
          ) : (
            <Field label="Email" hint="We'll send you a 6-digit code to confirm it's you.">
              <input
                required
                type="email"
                autoComplete="email"
                name="email"
                aria-invalid={badField === "email" || undefined}
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value);
                  if (badField === "email") setBadField(null);
                }}
                placeholder="you@example.com"
                className={inputClass}
              />
            </Field>
          )}
          <Field label="Message (optional)">
            <textarea
              rows={3}
              maxLength={500}
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              placeholder="What would you like help with?"
              className={`${inputClass} resize-none`}
            />
          </Field>
          <FormError message={error} />
          <PrimaryButton type="submit" disabled={busy}>
            {busy ? "Please wait…" : signedIn ? "Send request" : "Send code and continue"}
          </PrimaryButton>
        </form>
      )}
    </div>
  );
}
