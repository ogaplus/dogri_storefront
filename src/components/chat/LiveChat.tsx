"use client";

import { Loader2, RotateCcw, SendHorizontal } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { buildHandoffSummary, splitSummary, withSummary } from "@/lib/chat/summary";
import { SUPPORT_LIMITS, type SupportMessage } from "@/lib/chat/types";
import { SUPPORT_HOURS_TEXT, type SupportStatus } from "@/lib/support-hours";
import { cn } from "@/lib/utils";
import { useChatStore } from "@/store/chat-store";
import { ApiError } from "./api";
import { CodeStep } from "./CodeStep";
import { Field, FormError, LinkButton, PrimaryButton, inputClass } from "./fields";
import {
  loadSession,
  pollThread,
  requestCode,
  retryTeamMessage,
  sendTeamMessage,
  signOutSupport,
} from "./support-client";

const POLL_MS = 12_000;

function timeLabel(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
}

function ThreadMessage({ message, onRetry }: { message: SupportMessage; onRetry: (clientId: string) => void }) {
  const mine = message.sender !== "team";
  const { text, hasSummary } = mine ? splitSummary(message.body) : { text: message.body, hasSummary: false };
  return (
    <div className={cn("flex flex-col gap-1", mine ? "items-end" : "items-start")}>
      <p
        className={cn(
          "max-w-[88%] whitespace-pre-line break-words rounded-2xl px-4 py-2.5 text-[14px] leading-relaxed",
          mine ? "rounded-br-md bg-terracotta text-ivory" : "rounded-bl-md border border-border bg-white text-charcoal",
          message.pending && "opacity-60"
        )}
      >
        {text}
      </p>
      <p className="px-0.5 text-[11px] text-muted">
        {mine ? "You" : "DOGRI team"}
        {message.pending ? " · sending…" : message.createdAt ? ` · ${timeLabel(message.createdAt)}` : ""}
        {hasSummary && " · chat summary shared"}
      </p>
      {message.failed && message.clientId && (
        <button
          type="button"
          onClick={() => onRetry(message.clientId as string)}
          className="inline-flex items-center gap-1 text-[12px] text-terracotta underline underline-offset-4"
        >
          <RotateCcw className="h-3 w-3" aria-hidden />
          Not sent. Try again
        </button>
      )}
    </div>
  );
}

/** Sign in with an email code, then talk to the DOGRI team. Replies come from the Studio Support inbox. */
export function LiveChat({ status }: { status: SupportStatus | null }) {
  const pathname = usePathname();
  const support = useChatStore((s) => s.support);
  const thread = useChatStore((s) => s.thread);
  const botMessages = useChatStore((s) => s.messages);
  const summarySent = useChatStore((s) => s.summarySent);
  const markSummarySent = useChatStore((s) => s.markSummarySent);

  const [phase, setPhase] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [sendError, setSendError] = useState<string | null>(null);
  const logRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Is this visitor already signed in (chat or account)? Then they go straight to the thread.
  useEffect(() => {
    if (support.status === "idle") void loadSession();
  }, [support.status]);

  // New replies: every ~12 seconds while this step is open and the tab is visible.
  const ready = support.status === "ready";
  useEffect(() => {
    if (!ready) return;
    const tick = () => {
      if (document.visibilityState === "visible") void pollThread();
    };
    tick();
    const id = window.setInterval(tick, POLL_MS);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [ready]);

  useEffect(() => {
    const log = logRef.current;
    if (log) log.scrollTop = log.scrollHeight;
  }, [thread.length, ready]);

  const sendCode = async () => {
    setBusy(true);
    setError(null);
    try {
      await requestCode(email.trim());
      setPhase("code");
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Couldn't send the code. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const send = async () => {
    const typed = draft.trim();
    if (!typed) return;
    const summary = !summarySent && botMessages.length > 0 ? buildHandoffSummary(botMessages, pathname) : "";
    const body = withSummary(typed, summary, SUPPORT_LIMITS.message);
    setDraft("");
    setSendError(null);
    if (inputRef.current) inputRef.current.style.height = "auto";
    const result = await sendTeamMessage(body);
    if (result.ok) {
      if (summary) markSummarySent();
    } else if (result.error) {
      setSendError(result.error);
    }
  };

  if (support.status === "idle" || support.status === "checking") {
    return (
      <div className="flex flex-1 items-center justify-center gap-2 text-[13px] text-muted" role="status">
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
        Connecting…
      </div>
    );
  }

  if (support.status === "guest") {
    return (
      <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-5">
        <h2 tabIndex={-1} className="font-serif text-[22px] leading-tight outline-none">
          Chat with our team
        </h2>
        <p className="mb-5 mt-2 text-[13px] leading-relaxed text-muted">
          Enter your email and we&apos;ll send a 6-digit code. No password needed. Our replies arrive in this chat.
        </p>
        {phase === "email" ? (
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              void sendCode();
            }}
          >
            <Field label="Email">
              <input
                data-autofocus
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
                className={inputClass}
              />
            </Field>
            <Field label="Your name (optional)">
              <input
                autoComplete="name"
                maxLength={80}
                value={name}
                onChange={(event) => setName(event.target.value)}
                className={inputClass}
              />
            </Field>
            <FormError message={error} />
            <PrimaryButton type="submit" disabled={busy || !email.trim()}>
              {busy ? "Sending…" : "Send code"}
            </PrimaryButton>
          </form>
        ) : (
          <CodeStep
            email={email.trim()}
            name={name.trim()}
            submitLabel="Verify and start chat"
            onVerified={() => setPhase("email")}
            onChangeEmail={() => {
              setPhase("email");
              setError(null);
            }}
          />
        )}
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {status && !status.open && (
        <p className="border-b border-border bg-sand/60 px-4 py-2.5 text-[12px] leading-snug text-charcoal" role="status">
          Our team is offline right now ({SUPPORT_HOURS_TEXT}). Leave your message and we&apos;ll reply when we&apos;re
          back.
        </p>
      )}
      <div
        ref={logRef}
        role="log"
        aria-live="polite"
        aria-relevant="additions"
        aria-label="Conversation with the DOGRI team"
        className="flex-1 space-y-3 overflow-y-auto overscroll-contain px-4 py-4"
      >
        {thread.length === 0 && (
          <p className="rounded-2xl rounded-bl-md border border-border bg-white px-4 py-2.5 text-[14px] leading-relaxed text-charcoal">
            You&apos;re connected{support.customer?.name ? `, ${support.customer.name.split(" ")[0]}` : ""}. Tell us how
            we can help.
            {botMessages.length > 0 && " We'll share what you asked the assistant, so you don't have to repeat it."}
          </p>
        )}
        {thread.map((message) => (
          <ThreadMessage
            key={message.id}
            message={message}
            onRetry={(clientId) => void retryTeamMessage(clientId)}
          />
        ))}
      </div>

      <div className="border-t border-border bg-ivory">
        <form
          className="flex items-end gap-2 px-4 pb-2 pt-3"
          onSubmit={(event) => {
            event.preventDefault();
            void send();
          }}
        >
          <label className="sr-only" htmlFor="support-message">
            Message to the DOGRI team
          </label>
          <textarea
            id="support-message"
            ref={inputRef}
            data-autofocus
            rows={1}
            value={draft}
            maxLength={SUPPORT_LIMITS.typed}
            placeholder="Write to our team…"
            onChange={(event) => {
              setDraft(event.target.value);
              event.target.style.height = "auto";
              event.target.style.height = `${Math.min(event.target.scrollHeight, 112)}px`;
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault();
                void send();
              }
            }}
            className="max-h-28 min-h-[44px] flex-1 resize-none rounded-[22px] border border-border bg-white px-4 py-2.5 text-base leading-snug outline-none placeholder:text-muted/70 focus:border-terracotta md:text-[14px]"
          />
          <button
            type="submit"
            disabled={!draft.trim()}
            aria-label="Send message"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-terracotta text-ivory transition-colors hover:bg-terracotta-dark disabled:cursor-not-allowed disabled:opacity-40"
          >
            <SendHorizontal className="h-4 w-4" aria-hidden />
          </button>
        </form>
        {sendError && (
          <p className="px-4 pb-1 text-[12px] text-terracotta" role="alert">
            {sendError}
          </p>
        )}
        <p className="px-4 pb-3 text-[11px] leading-snug text-muted">
          {support.customer?.email ? `Signed in as ${support.customer.email}. ` : ""}
          {support.via === "support" && (
            <LinkButton className="text-[11px]" onClick={() => void signOutSupport()}>
              Sign out
            </LinkButton>
          )}
        </p>
      </div>
    </div>
  );
}
