"use client";

import { ArrowRight, CalendarClock, MessageCircle, MessagesSquare, Phone } from "lucide-react";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { BRAND } from "@/lib/constants";
import { buildWhatsAppText } from "@/lib/chat/summary";
import { SUPPORT_HOURS_TEXT, type SupportStatus } from "@/lib/support-hours";
import { useCanCall } from "@/lib/use-can-call";
import { cn } from "@/lib/utils";
import { useChatStore } from "@/store/chat-store";

const TEL = `tel:${BRAND.phone.replace(/\s+/g, "")}`;
const WHATSAPP_NUMBER = BRAND.phone.replace(/\D/g, "");

interface RowProps {
  icon: ReactNode;
  title: string;
  hint: string;
  primary?: boolean;
  href?: string;
  external?: boolean;
  onClick?: () => void;
}

function OptionRow({ icon, title, hint, primary, href, external, onClick }: RowProps) {
  const className = cn(
    "group flex w-full items-center gap-3 rounded-2xl border px-3.5 py-3 text-left transition-colors",
    primary
      ? "border-terracotta bg-terracotta text-ivory hover:bg-terracotta-dark"
      : "border-border bg-white text-charcoal hover:border-terracotta"
  );
  const body = (
    <>
      <span className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-full", primary ? "bg-ivory/15" : "bg-sand text-terracotta")}>
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="label-caps block text-[12px]">{title}</span>
        <span className={cn("mt-0.5 block text-[12px] leading-snug", primary ? "text-ivory/80" : "text-muted")}>{hint}</span>
      </span>
      {(href || onClick) && (
        <ArrowRight className="h-4 w-4 shrink-0 transition-transform group-hover:translate-x-0.5" aria-hidden />
      )}
    </>
  );
  if (!href && !onClick) {
    return <div className={cn(className, "cursor-default")}>{body}</div>;
  }
  if (href) {
    return (
      <a
        href={href}
        className={className}
        {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      >
        {body}
        {external && <span className="sr-only"> (opens in a new tab)</span>}
      </a>
    );
  }
  return (
    <button type="button" onClick={onClick} className={className}>
      {body}
    </button>
  );
}

/** The handoff step: how to reach a person. What is offered depends on India office hours. */
export function CareOptions({
  status,
  onLive,
  onCallback,
}: {
  status: SupportStatus | null;
  onLive: () => void;
  onCallback: () => void;
}) {
  const pathname = usePathname();
  const canCall = useCanCall();
  const messages = useChatStore((s) => s.messages);
  const whatsapp = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(buildWhatsAppText(messages, pathname))}`;

  return (
    <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-5">
      <h2 data-autofocus tabIndex={-1} className="font-serif text-[22px] leading-tight outline-none">
        Talk to customer care
      </h2>

      {status === null ? (
        <p className="mt-3 text-[13px] text-muted" role="status">
          Checking availability…
        </p>
      ) : status.open ? (
        <>
          <p className="mt-3 flex items-start gap-2 text-[13px] leading-snug text-charcoal">
            <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-success" aria-hidden />
            <span>
              Our team is online until {status.closesLabel} IST today.
              <span className="block text-muted">Hours: {SUPPORT_HOURS_TEXT}</span>
            </span>
          </p>
          <div className="mt-5 space-y-2.5">
            <OptionRow
              primary
              icon={<MessagesSquare className="h-5 w-5" aria-hidden />}
              title="Chat with our team"
              hint="Replies appear right here. We'll share what you asked the assistant."
              onClick={onLive}
            />
            <OptionRow
              icon={<Phone className="h-5 w-5" aria-hidden />}
              title={canCall ? "Call us" : "Call us on"}
              hint={BRAND.phone}
              href={canCall ? TEL : undefined}
            />
            <OptionRow
              icon={<MessageCircle className="h-5 w-5" aria-hidden />}
              title="WhatsApp"
              hint="Opens WhatsApp with a short summary of this chat"
              href={whatsapp}
              external
            />
          </div>
        </>
      ) : (
        <>
          <div className="mt-3 border border-border bg-sand/60 px-3.5 py-3 text-[13px] leading-snug" role="status">
            <p className="font-bold text-charcoal">We&apos;re offline — back {SUPPORT_HOURS_TEXT}</p>
            {status.opensLabelLong && <p className="mt-1 text-muted">Next opening: {status.opensLabelLong}</p>}
          </div>
          <div className="mt-5 space-y-2.5">
            <OptionRow
              primary
              icon={<CalendarClock className="h-5 w-5" aria-hidden />}
              title="Leave a message / request a callback"
              hint="We'll reply as soon as we're back"
              onClick={onCallback}
            />
            <OptionRow
              icon={<MessageCircle className="h-5 w-5" aria-hidden />}
              title="WhatsApp"
              hint="Send a message now. We'll reply when we're back."
              href={whatsapp}
              external
            />
          </div>
          <p className="mt-5 text-[12px] leading-relaxed text-muted">
            Phone lines open {SUPPORT_HOURS_TEXT}: <span className="whitespace-nowrap">{BRAND.phone}</span>.<br />
            Email any time:{" "}
            <a href={`mailto:${BRAND.email}`} className="underline underline-offset-4 hover:text-terracotta">
              {BRAND.email}
            </a>
          </p>
        </>
      )}
    </div>
  );
}
