"use client";

import { sizeLabel } from "@/lib/sizes";
import Link from "next/link";
import { use, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
import { SignInForm } from "@/components/account/SignInForm";
import { fieldInput } from "@/components/commerce/ui";
import { ApiError, api } from "@/lib/account-api";
import { useRefreshTick } from "@/lib/use-refresh-tick";
import { KIND_LABEL, RESOLUTION_LABEL, STATUS_LABEL, STATUS_TONE, reasonLabel } from "@/lib/concerns";
import { cn, formatDate, formatPrice } from "@/lib/utils";
import { useAccountStore } from "@/store/account-store";
import type { Concern } from "@/types/account";
import { PageLoader } from "@/components/ui/Loader";

const STEPS: Concern["status"][] = ["open", "in_review", "approved", "resolved"];

export default function ConcernPage({ params }: { params: Promise<{ number: string }> }) {
  const { number } = use(params);
  const status = useAccountStore((s) => s.status);
  const isNew = useSearchParams().get("new") === "1";
  const [concern, setConcern] = useState<Concern | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reply, setReply] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);

  const refreshTick = useRefreshTick();
  useEffect(() => {
    if (status !== "signed-in") return;
    const load = () =>
      api<Concern>("GET", `/api/account/concerns/${encodeURIComponent(number)}`)
        .then(setConcern)
        .catch((e) => setError(e instanceof ApiError ? e.message : "Couldn't load this request."));
    void load();
    // New replies from DOGRI show up without a refresh.
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, 30_000);
    return () => window.clearInterval(timer);
  }, [status, number, refreshTick]);

  if (status === "loading") return <PageLoader />;
  if (status === "guest") {
    return (
      <div className="container-premium flex justify-center py-12">
        <SignInForm title="Sign in to see this request" />
      </div>
    );
  }
  if (error) return <div className="container-premium py-16 text-[13px] text-terracotta">{error}</div>;
  if (!concern) return <PageLoader />;

  const send = async () => {
    if (!reply.trim()) return;
    setSending(true);
    setSendError(null);
    try {
      setConcern(await api<Concern>("POST", `/api/account/concerns/${encodeURIComponent(number)}/messages`, { body: reply.trim() }));
      setReply("");
    } catch (e) {
      setSendError(e instanceof ApiError ? e.message : "Couldn't send. Please try again.");
    } finally {
      setSending(false);
    }
  };

  const stepIndex = STEPS.indexOf(concern.status === "closed" ? "resolved" : concern.status);
  const ended = concern.status === "rejected" || concern.status === "closed";

  return (
    <div className="container-premium max-w-3xl py-8 md:py-12">
      <nav aria-label="Breadcrumb" className="text-[12.5px]">
        <Link href="/account" className="hover:text-terracotta hover:underline">My Account</Link>
        <span className="mx-1.5 text-muted">›</span>
        <Link href="/account?tab=concerns" className="hover:text-terracotta hover:underline">Returns &amp; concerns</Link>
        <span className="mx-1.5 text-muted">›</span>
        <span className="text-terracotta">{concern.number}</span>
      </nav>

      {isNew && (
        <div className="mt-6 flex gap-3 rounded-lg border border-success/50 bg-success/5 p-4" role="status">
          <CheckCircle2 className="h-5 w-5 shrink-0 text-success" strokeWidth={1.6} aria-hidden />
          <p className="text-[13px]">We&apos;ve got your request. Our team will reply here, usually within one working day.</p>
        </div>
      )}

      <div className="mt-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-serif text-[24px] tracking-[0.03em] md:text-[28px]">
            {KIND_LABEL[concern.kind]} {concern.number}
          </h1>
          <p className="mt-1 text-[13px] text-muted">
            For order{" "}
            <Link href={`/account/orders/${encodeURIComponent(concern.orderNumber)}`} className="underline underline-offset-2">
              {concern.orderNumber}
            </Link>{" "}
            · raised {formatDate(concern.createdAt)}
          </p>
        </div>
        <span className={cn("rounded-full px-3 py-1 text-[12px] font-semibold", STATUS_TONE[concern.status])}>
          {STATUS_LABEL[concern.status]}
        </span>
      </div>

      {!ended && (
        <ol className="mt-6 grid grid-cols-4 gap-1" aria-label="Progress">
          {STEPS.map((step, i) => (
            <li key={step} className="text-center text-[11px]">
              <span className={cn("mb-1.5 block h-1.5 rounded-full", i <= stepIndex ? "bg-[#ab3335]" : "bg-border")} />
              {STATUS_LABEL[step]}
            </li>
          ))}
        </ol>
      )}

      <section className="mt-6 rounded-lg border border-border bg-white p-4 text-[13px]">
        <p>
          <span className="font-semibold">Reason:</span> {reasonLabel(concern.kind, concern.reason)}
        </p>
        {concern.details && <p className="mt-2 whitespace-pre-wrap">{concern.details}</p>}
        {concern.items.length > 0 && (
          <ul className="mt-3 divide-y divide-border border-t border-border">
            {concern.items.map((item) => (
              <li key={item.lineNumber} className="flex gap-3 py-3">
                {item.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={item.imageUrl} alt="" className="h-16 w-12 shrink-0 bg-sand object-cover" />
                ) : null}
                <div>
                  <p className="font-medium">{item.title}</p>
                  <p className="text-[12px] text-muted">
                    Size {sizeLabel(item.size)} · {item.quantity} pc{item.quantity === 1 ? "" : "s"}
                    {item.exchangeSize ? ` · exchange for ${item.exchangeSize}` : ""}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
        {concern.resolution && (
          <p className="mt-3 border-t border-border pt-3">
            <span className="font-semibold">Outcome:</span> {RESOLUTION_LABEL[concern.resolution] ?? concern.resolution}
            {concern.refundAmount != null && concern.refundAmount > 0 ? ` · ${formatPrice(concern.refundAmount)}` : ""}
          </p>
        )}
      </section>

      <section className="mt-6">
        <h2 className="mb-3 text-[15px] font-semibold">Messages</h2>
        <ul className="space-y-3">
          {(concern.messages ?? []).length === 0 && (
            <li className="text-[13px] text-muted">No replies yet.</li>
          )}
          {(concern.messages ?? []).map((m, i) =>
            m.author === "system" ? (
              <li key={i} className="text-center text-[11.5px] text-muted">
                {m.body} · {formatDate(m.createdAt)}
              </li>
            ) : (
              <li key={i} className={cn("flex", m.author === "customer" ? "justify-end" : "justify-start")}>
                <div
                  className={cn(
                    "max-w-[85%] rounded-2xl px-4 py-2.5 text-[13px]",
                    m.author === "customer" ? "bg-[#ab3335] text-white" : "border border-border bg-white"
                  )}
                >
                  <p className="whitespace-pre-wrap">{m.body}</p>
                  <p className={cn("mt-1 text-[10.5px]", m.author === "customer" ? "text-white/75" : "text-muted")}>
                    {m.author === "customer" ? "You" : "DOGRI"} · {formatDate(m.createdAt)}
                  </p>
                </div>
              </li>
            )
          )}
        </ul>
        {concern.status !== "closed" && (
          <div className="mt-4">
            <textarea
              className={cn(fieldInput, "h-24 resize-y py-2")}
              placeholder="Write a message to DOGRI"
              maxLength={2000}
              value={reply}
              onChange={(e) => setReply(e.target.value)}
              aria-label="Your message"
            />
            {sendError && (
              <p className="mt-2 text-[12.5px] text-terracotta" role="alert">
                {sendError}
              </p>
            )}
            <button
              type="button"
              disabled={sending || !reply.trim()}
              onClick={() => void send()}
              className="mt-2 inline-flex h-10 items-center justify-center rounded-full bg-[#ab3335] px-6 text-[13.5px] font-semibold text-white hover:bg-[#962a2c] disabled:opacity-50"
            >
              {sending ? "Sending…" : "Send"}
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
