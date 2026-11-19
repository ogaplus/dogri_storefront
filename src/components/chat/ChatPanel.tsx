"use client";

import { ArrowLeft, RotateCcw, X } from "lucide-react";
import { useCallback, useEffect, useRef } from "react";
import type { SupportStatus } from "@/lib/support-hours";
import { cn } from "@/lib/utils";
import { useChatStore, type ChatStep } from "@/store/chat-store";
import { BotChat } from "./BotChat";
import { CallbackForm } from "./CallbackForm";
import { CareOptions } from "./CareOptions";
import { useBodyScrollLock, useFocusTrap, useIsMobile, useSupportStatus, useVisualViewport } from "./hooks";
import { LiveChat } from "./LiveChat";

const BACK: Partial<Record<ChatStep, ChatStep>> = { care: "chat", live: "care", callback: "care" };
const BACK_LABEL: Partial<Record<ChatStep, string>> = {
  care: "Back to the assistant",
  live: "Back to customer care options",
  callback: "Back to customer care options",
};

function StatusPill({ status, onClick }: { status: SupportStatus | null; onClick?: () => void }) {
  const content = (
    <>
      <span
        className={cn("h-2 w-2 shrink-0 rounded-full", status?.open ? "bg-[#9db8a2]" : "bg-rose")}
        aria-hidden
      />
      <span>{status ? status.pill : "Checking availability…"}</span>
    </>
  );
  const className = "mt-1.5 inline-flex max-w-full items-center gap-2 text-left text-[11px] leading-tight tracking-wide text-ivory/85";
  return onClick ? (
    <button type="button" onClick={onClick} className={cn(className, "hover:text-ivory")}>
      {content}
      <span className="sr-only">. Open customer care options</span>
    </button>
  ) : (
    <p className={className} role="status">
      {content}
    </p>
  );
}

/**
 * The chat panel: a full-screen sheet on phones, a 380px panel on larger screens. It is one
 * dialog; the bot, the customer care options, the live chat and the callback form are steps
 * inside it (never a second dialog on top).
 */
export function ChatPanel() {
  const step = useChatStore((s) => s.step);
  const setStep = useChatStore((s) => s.setStep);
  const hasMessages = useChatStore((s) => s.messages.length > 0);
  const status = useSupportStatus();
  const isMobile = useIsMobile();
  const panelRef = useRef<HTMLDivElement>(null);

  const close = useCallback(() => useChatStore.getState().closeChat(), []);
  useFocusTrap(panelRef, close);
  useBodyScrollLock(isMobile);
  useVisualViewport(isMobile);

  // Move focus into the step that just appeared. On phones the assistant step doesn't grab the
  // message box, so the keyboard doesn't pop up over the greeting.
  const supportStatus = useChatStore((s) => s.support.status);
  const isMobileRef = useRef(isMobile);
  useEffect(() => {
    isMobileRef.current = isMobile;
  }, [isMobile]);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const root = panelRef.current;
      if (!root) return;
      const title = root.querySelector<HTMLElement>("#chat-title");
      const field = root.querySelector<HTMLElement>(`[data-step="${step}"] [data-autofocus]`);
      const target = step === "chat" && isMobileRef.current ? title : (field ?? title);
      target?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [step]);

  // Steps that load first ("Connecting…") get their field a moment later: hand focus over then,
  // unless the customer has already moved on to something else.
  useEffect(() => {
    if (step === "chat") return;
    const root = panelRef.current;
    if (!root) return;
    const frame = requestAnimationFrame(() => {
      const active = document.activeElement;
      if (active && active !== root && active.id !== "chat-title") return;
      root.querySelector<HTMLElement>(`[data-step="${step}"] [data-autofocus]`)?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [step, supportStatus]);

  // Following a link on a phone should reveal the page, not stay behind the sheet.
  const navigate = useCallback(() => {
    if (window.matchMedia("(max-width: 767px)").matches) close();
  }, [close]);

  const back = BACK[step];

  return (
    <div
      ref={panelRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="chat-title"
      className={cn(
        "animate-fade-in fixed z-[60] flex flex-col overflow-hidden bg-ivory text-charcoal",
        "inset-x-0 top-[var(--chat-top,0px)] h-[var(--chat-vh,100dvh)]",
        "md:inset-x-auto md:right-6 md:bottom-6 md:top-auto md:h-[min(640px,calc(100dvh-3rem))] md:w-[380px] md:rounded-[22px] md:border md:border-border md:shadow-[0_28px_70px_-24px_rgba(122,26,21,0.45)]"
      )}
    >
      <header className="relative flex items-start gap-2 bg-wine px-4 pb-3.5 pt-[max(0.875rem,env(safe-area-inset-top))] text-ivory md:pt-3.5">
        {back && (
          <button
            type="button"
            onClick={() => setStep(back)}
            aria-label={BACK_LABEL[step]}
            className="-ml-1.5 mt-0.5 grid h-8 w-8 shrink-0 place-items-center text-ivory/90 transition-colors hover:text-white"
          >
            <ArrowLeft className="h-[18px] w-[18px]" aria-hidden />
          </button>
        )}
        <div className="min-w-0 flex-1">
          <p id="chat-title" tabIndex={-1} className="font-serif text-[19px] leading-tight tracking-wide outline-none">
            DOGRI Help
          </p>
          <StatusPill status={status} onClick={step === "chat" ? () => setStep("care") : undefined} />
        </div>
        {step === "chat" && hasMessages && (
          <button
            type="button"
            onClick={() => useChatStore.getState().clearConversation()}
            aria-label="Start a new chat"
            title="Start a new chat"
            className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center text-ivory/80 transition-colors hover:text-white"
          >
            <RotateCcw className="h-4 w-4" aria-hidden />
          </button>
        )}
        <button
          type="button"
          onClick={close}
          aria-label="Close chat"
          className="-mr-1.5 mt-0.5 grid h-8 w-8 shrink-0 place-items-center text-ivory/90 transition-colors hover:text-white"
        >
          <X className="h-5 w-5" aria-hidden />
        </button>
        <span className="absolute inset-x-0 bottom-0 h-px bg-gold/60" aria-hidden />
      </header>

      {/* The assistant stays mounted so a half-written question and the scroll position survive a visit to the other steps. */}
      <div data-step="chat" className={step === "chat" ? "flex min-h-0 flex-1 flex-col" : "hidden"}>
        <BotChat onNavigate={navigate} onCare={() => setStep("care")} />
      </div>
      {step === "care" && (
        <div data-step="care" className="flex min-h-0 flex-1 flex-col">
          <CareOptions status={status} onLive={() => setStep("live")} onCallback={() => setStep("callback")} />
        </div>
      )}
      {step === "live" && (
        <div data-step="live" className="flex min-h-0 flex-1 flex-col">
          <LiveChat status={status} />
        </div>
      )}
      {step === "callback" && (
        <div data-step="callback" className="flex min-h-0 flex-1 flex-col">
          <CallbackForm
            status={status}
            onOpenThread={() => setStep("live")}
            onBackToChat={() => setStep("chat")}
          />
        </div>
      )}
    </div>
  );
}
