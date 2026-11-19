"use client";

import Link from "next/link";
import { ArrowUpRight, Headset, SendHorizontal } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { CHAT_LIMITS, type ChatMessage } from "@/lib/chat/types";
import { cn } from "@/lib/utils";
import { useChatStore } from "@/store/chat-store";
import { sendBotMessage } from "./bot-client";
import { ProductMiniCard } from "./ProductMiniCard";

export const CARE_LABEL = "Talk to customer care";
const DEFAULT_CHIPS = ["Track my order", "Shipping & delivery", "Returns & exchange", "Size help", CARE_LABEL];

const WELCOME =
  "Namaste! I'm the DOGRI help assistant. Ask me about our kurta sets, sizes, delivery or returns, or pick a question below.";

function Chip({ label, onPick, large }: { label: string; onPick: (label: string) => void; large?: boolean }) {
  const care = label === CARE_LABEL;
  return (
    <button
      type="button"
      onClick={() => onPick(label)}
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-[12px] tracking-wide transition-colors",
        large ? "py-2" : "py-1.5",
        care
          ? "border-terracotta bg-terracotta/5 text-terracotta hover:bg-terracotta hover:text-ivory"
          : "border-border bg-white text-charcoal hover:border-terracotta hover:text-terracotta"
      )}
    >
      {care && <Headset className="h-3.5 w-3.5" aria-hidden />}
      {label}
    </button>
  );
}

function Bubble({ message, onNavigate, onCare }: { message: ChatMessage; onNavigate: () => void; onCare: () => void }) {
  if (message.role === "user") {
    return (
      <div className="flex justify-end">
        <p className="max-w-[85%] whitespace-pre-line break-words rounded-2xl rounded-br-md bg-terracotta px-4 py-2.5 text-[14px] leading-relaxed text-ivory">
          {message.text}
        </p>
      </div>
    );
  }
  return (
    <div className="flex flex-col items-start gap-2" data-message-id={message.id}>
      <p
        className={cn(
          "max-w-[90%] whitespace-pre-line break-words rounded-2xl rounded-bl-md border bg-white px-4 py-2.5 text-[14px] leading-relaxed text-charcoal",
          message.error ? "border-terracotta/40" : "border-border"
        )}
      >
        {message.text}
      </p>
      {message.products && message.products.length > 0 && (
        <ul className="w-[90%] divide-y divide-border overflow-hidden rounded-2xl border border-border bg-white" aria-label="Products">
          {message.products.map((product) => (
            <ProductMiniCard key={product.handle} product={product} onNavigate={onNavigate} />
          ))}
        </ul>
      )}
      {message.links && message.links.length > 0 && (
        <div className="flex flex-wrap gap-x-4 gap-y-1.5">
          {message.links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              onClick={onNavigate}
              className="inline-flex items-center gap-1 text-[12px] text-terracotta underline underline-offset-4 hover:text-terracotta-dark"
            >
              {link.label}
              <ArrowUpRight className="h-3 w-3" aria-hidden />
            </Link>
          ))}
        </div>
      )}
      {message.handoff && (
        <button
          type="button"
          onClick={onCare}
          className="label-caps inline-flex items-center gap-2 rounded-full border border-terracotta px-4 py-2 text-[11px] text-terracotta transition-colors hover:bg-terracotta hover:text-ivory"
        >
          <Headset className="h-3.5 w-3.5" aria-hidden />
          {CARE_LABEL}
        </button>
      )}
    </div>
  );
}

function TypingBubble() {
  return (
    <div className="flex" role="status">
      <span className="sr-only">DOGRI assistant is typing</span>
      <span className="flex items-center gap-1 rounded-2xl rounded-bl-md border border-border bg-white px-4 py-3.5" aria-hidden>
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className="h-1.5 w-1.5 animate-pulse rounded-full bg-rose"
            style={{ animationDelay: `${i * 160}ms` }}
          />
        ))}
      </span>
    </div>
  );
}

export function BotChat({ onNavigate, onCare }: { onNavigate: () => void; onCare: () => void }) {
  const messages = useChatStore((s) => s.messages);
  const typing = useChatStore((s) => s.typing);
  const [value, setValue] = useState("");
  const logRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Scroll to the start of a new bot reply (so its text isn't pushed out of view by its cards),
  // and to the bottom for the customer's own message.
  useEffect(() => {
    const log = logRef.current;
    if (!log || messages.length === 0) return;
    const last = messages[messages.length - 1];
    if (last.role === "assistant") {
      const el = log.querySelector<HTMLElement>(`[data-message-id="${last.id}"]`);
      log.scrollTop = el ? Math.max(0, el.offsetTop - 12) : log.scrollHeight;
    } else {
      log.scrollTop = log.scrollHeight;
    }
  }, [messages]);

  useEffect(() => {
    if (typing && logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [typing]);

  const pick = (label: string) => {
    if (label === CARE_LABEL) onCare();
    else void sendBotMessage(label);
  };

  const submit = () => {
    const text = value.trim();
    if (!text || typing) return;
    setValue("");
    if (inputRef.current) inputRef.current.style.height = "auto";
    void sendBotMessage(text);
    inputRef.current?.focus();
  };

  const empty = messages.length === 0;
  const lastAssistant = [...messages].reverse().find((m) => m.role === "assistant");
  // The customer care shortcut comes first so it is never scrolled out of view.
  const chips = (lastAssistant?.suggestions?.length ? lastAssistant.suggestions : DEFAULT_CHIPS)
    .slice(0, 5)
    .sort((a, b) => Number(b === CARE_LABEL) - Number(a === CARE_LABEL));

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div
        ref={logRef}
        role="log"
        aria-live="polite"
        aria-relevant="additions"
        aria-label="Conversation with the DOGRI assistant"
        className="relative flex-1 space-y-3 overflow-y-auto overscroll-contain px-4 py-4"
      >
        <div className="flex flex-col items-start gap-3">
          <p className="max-w-[90%] rounded-2xl rounded-bl-md border border-border bg-white px-4 py-2.5 text-[14px] leading-relaxed text-charcoal">
            {WELCOME}
          </p>
          {empty && (
            <div className="flex flex-wrap gap-2">
              {DEFAULT_CHIPS.map((label) => (
                <Chip key={label} label={label} onPick={pick} large />
              ))}
            </div>
          )}
        </div>
        {messages.map((message) => (
          <Bubble key={message.id} message={message} onNavigate={onNavigate} onCare={onCare} />
        ))}
        {typing && <TypingBubble />}
      </div>

      <div className="border-t border-border bg-ivory">
        {!empty && (
          <div className="scrollbar-hide flex gap-2 overflow-x-auto px-4 pt-3" aria-label="Suggested questions">
            {chips.map((label) => (
              <Chip key={label} label={label} onPick={pick} />
            ))}
          </div>
        )}
        <form
          className="flex items-end gap-2 px-4 pb-3 pt-3"
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
        >
          <label className="sr-only" htmlFor="chat-message">
            Your message
          </label>
          <textarea
            id="chat-message"
            ref={inputRef}
            data-autofocus
            rows={1}
            value={value}
            maxLength={CHAT_LIMITS.userMessage}
            placeholder="Type your question…"
            onChange={(event) => {
              setValue(event.target.value);
              event.target.style.height = "auto";
              event.target.style.height = `${Math.min(event.target.scrollHeight, 112)}px`;
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault();
                submit();
              }
            }}
            className="max-h-28 min-h-[44px] flex-1 resize-none rounded-[22px] border border-border bg-white px-4 py-2.5 text-base leading-snug outline-none placeholder:text-muted/70 focus:border-terracotta md:text-[14px]"
          />
          <button
            type="submit"
            disabled={!value.trim() || typing}
            aria-label="Send message"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-terracotta text-ivory transition-colors hover:bg-terracotta-dark disabled:cursor-not-allowed disabled:opacity-40"
          >
            <SendHorizontal className="h-4 w-4" aria-hidden />
          </button>
        </form>
        <p className="px-4 pb-3 text-[11px] leading-snug text-muted">
          Please don&apos;t share passwords or card details in chat.
          {value.length > CHAT_LIMITS.userMessage - 80 && (
            <span className="ml-2 tabular-nums">
              {value.length}/{CHAT_LIMITS.userMessage}
            </span>
          )}
        </p>
      </div>
    </div>
  );
}
