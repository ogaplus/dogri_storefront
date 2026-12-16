"use client";

import { sizeLabel } from "@/lib/sizes";
import Link from "next/link";
import { MapPin } from "lucide-react";
import { Suspense, use, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { SignInForm } from "@/components/account/SignInForm";
import { fieldInput, fieldLabel } from "@/components/commerce/ui";
import { ApiError, api } from "@/lib/account-api";
import { CONCERN_REASONS, EXCHANGE_SIZES } from "@/lib/concerns";
import { BRAND } from "@/lib/constants";
import { cn, formatDate, formatPrice } from "@/lib/utils";
import { useAccountStore } from "@/store/account-store";
import type { Concern, ConcernKind, OrderDetail } from "@/types/account";
import { PageLoader } from "@/components/ui/Loader";

const KINDS: { id: ConcernKind; title: string; note: string }[] = [
  { id: "return", title: "Return items", note: "Send items back for a refund" },
  { id: "exchange", title: "Exchange", note: "Get a different size" },
  { id: "issue", title: "Something else", note: "Missing, damaged, delivery, payment…" },
];

interface Pick {
  quantity: number;
  exchangeSize: string;
}

function HelpInner({ number }: { number: string }) {
  const status = useAccountStore((s) => s.status);
  const router = useRouter();
  const params = useSearchParams();
  const initial = (KINDS.find((k) => k.id === params.get("type"))?.id ?? "issue") as ConcernKind;
  const [kind, setKind] = useState<ConcernKind>(initial);
  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [picks, setPicks] = useState<Record<number, Pick>>({});
  const [reason, setReason] = useState("");
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (status !== "signed-in") return;
    api<OrderDetail>("GET", `/api/account/orders/${encodeURIComponent(number)}`)
      .then(setOrder)
      .catch((e) => setLoadError(e instanceof ApiError ? e.message : "Couldn't load this order."));
  }, [status, number]);

  if (status === "loading") return <PageLoader />;
  if (status === "guest") {
    return (
      <div className="container-premium flex justify-center py-12">
        <SignInForm title="Sign in to get help with this order" />
      </div>
    );
  }
  if (loadError) return <div className="container-premium py-16 text-[13px] text-terracotta">{loadError}</div>;
  if (!order || !order.actions) return <div className="container-premium py-16 text-center text-[13px] text-muted">Loading order…</div>;

  const actions = order.actions;
  const allowed: Record<ConcernKind, boolean> = { return: actions.canReturn, exchange: actions.canExchange, issue: true };
  const lineFree = (line: number) => actions.lines.find((l) => l.lineNumber === line)?.returnable ?? 0;
  const needsItems = kind !== "issue";

  const toggle = (line: number, on: boolean) =>
    setPicks((prev) => {
      const next = { ...prev };
      if (on) next[line] = { quantity: 1, exchangeSize: "" };
      else delete next[line];
      return next;
    });

  const submit = async () => {
    setError(null);
    const items = Object.entries(picks).map(([line, p]) => ({
      lineNumber: Number(line),
      quantity: p.quantity,
      exchangeSize: kind === "exchange" ? p.exchangeSize : undefined,
    }));
    if (needsItems && items.length === 0) return setError("Choose at least one item.");
    if (kind === "exchange" && items.some((i) => !i.exchangeSize)) return setError("Choose the size you want for each item.");
    if (!reason) return setError("Choose a reason.");
    if (kind === "issue" && details.trim().length < 5) return setError("Tell us a little about the problem.");
    setBusy(true);
    try {
      const created = await api<Concern>("POST", `/api/account/orders/${encodeURIComponent(order.number)}/concerns`, {
        kind,
        items,
        reason,
        details: details.trim(),
      });
      router.push(`/account/concerns/${created.number}?new=1`);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Couldn't send your request. Please try again.");
      setBusy(false);
    }
  };

  return (
    <div className="container-premium max-w-3xl py-8 md:py-12">
      <nav aria-label="Breadcrumb" className="text-[12.5px]">
        <Link href="/account" className="hover:text-terracotta hover:underline">My Account</Link>
        <span className="mx-1.5 text-muted">›</span>
        <Link href={`/account/orders/${encodeURIComponent(order.number)}`} className="hover:text-terracotta hover:underline">
          {order.number}
        </Link>
        <span className="mx-1.5 text-muted">›</span>
        <span className="text-terracotta">Get help</span>
      </nav>
      <h1 className="mt-4 font-serif text-[26px] tracking-[0.03em] md:text-[30px]">What can we help with?</h1>
      <p className="mt-1 text-[13px] text-muted">
        Order {order.number} · placed {formatDate(order.createdAt)}
        {actions.deliveredAt ? ` · delivered ${formatDate(actions.deliveredAt)}` : ""}
      </p>

      <div className="mt-6 grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Request type">
        {KINDS.map((k) => (
          <button
            key={k.id}
            type="button"
            role="radio"
            aria-checked={kind === k.id}
            disabled={!allowed[k.id]}
            onClick={() => {
              setKind(k.id);
              setReason("");
              setError(null);
            }}
            className={cn(
              "rounded-lg border p-4 text-left transition disabled:cursor-not-allowed disabled:opacity-45",
              kind === k.id ? "border-terracotta bg-terracotta/[0.05] ring-1 ring-terracotta" : "border-border bg-white hover:border-charcoal"
            )}
          >
            <span className="block text-[14px] font-semibold">{k.title}</span>
            <span className="mt-0.5 block text-[12px] text-muted">
              {allowed[k.id]
                ? k.note
                : k.id === "return"
                  ? `Open for ${actions.returnsPolicy.returnDays} days after delivery`
                  : `Open for ${actions.returnsPolicy.exchangeDays} days after delivery`}
            </span>
          </button>
        ))}
      </div>

      <section className="mt-8">
        <h2 className="mb-3 text-[15px] font-semibold">
          {needsItems ? "Which items?" : "Which items is this about? (optional)"}
        </h2>
        <ul className="divide-y divide-border rounded-lg border border-border bg-white">
          {order.items.map((item, index) => {
            const line = index + 1;
            const free = needsItems ? lineFree(line) : item.quantity;
            const pick = picks[line];
            const disabled = free <= 0;
            return (
              <li key={line} className={cn("flex gap-4 p-4", disabled && "opacity-50")}>
                <input
                  type="checkbox"
                  className="mt-1 h-4 w-4 accent-[#ab3335]"
                  checked={Boolean(pick)}
                  disabled={disabled}
                  onChange={(e) => toggle(line, e.target.checked)}
                  aria-label={`Choose ${item.title}`}
                />
                {item.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={item.imageUrl} alt="" className="h-20 w-16 shrink-0 bg-sand object-cover" />
                ) : (
                  <span className="h-20 w-16 shrink-0 bg-sand" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-medium leading-snug">{item.title}</p>
                  <p className="mt-0.5 text-[12px] text-muted">
                    Size {sizeLabel(item.size)} · Qty {item.quantity} · {formatPrice(item.unitPrice)} each
                  </p>
                  {disabled && needsItems && <p className="mt-1 text-[12px]">Already in a return or exchange.</p>}
                  {pick && (
                    <div className="mt-3 flex flex-wrap gap-3">
                      {free > 1 && (
                        <label className="text-[12px]">
                          How many
                          <select
                            className={cn(fieldInput, "ml-2 inline-block h-10 w-20 py-0")}
                            value={pick.quantity}
                            onChange={(e) =>
                              setPicks((prev) => ({ ...prev, [line]: { ...pick, quantity: Number(e.target.value) } }))
                            }
                          >
                            {Array.from({ length: free }, (_, i) => i + 1).map((n) => (
                              <option key={n} value={n}>
                                {n}
                              </option>
                            ))}
                          </select>
                        </label>
                      )}
                      {kind === "exchange" && (
                        <label className="text-[12px]">
                          New size
                          <select
                            className={cn(fieldInput, "ml-2 inline-block h-10 w-24 py-0")}
                            value={pick.exchangeSize}
                            onChange={(e) =>
                              setPicks((prev) => ({ ...prev, [line]: { ...pick, exchangeSize: e.target.value } }))
                            }
                          >
                            <option value="">Choose</option>
                            {EXCHANGE_SIZES.filter((sz) => sz !== item.size).map((sz) => (
                              <option key={sz} value={sz}>
                                {sz}
                              </option>
                            ))}
                          </select>
                        </label>
                      )}
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="mt-8 grid gap-4">
        <div>
          <label className={fieldLabel} htmlFor="concern-reason">
            Reason
          </label>
          <select id="concern-reason" className={fieldInput} value={reason} onChange={(e) => setReason(e.target.value)}>
            <option value="">Choose a reason</option>
            {CONCERN_REASONS[kind].map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className={fieldLabel} htmlFor="concern-details">
            {kind === "issue" ? "Tell us what happened" : "Anything we should know? (optional)"}
          </label>
          <textarea
            id="concern-details"
            className={cn(fieldInput, "h-28 resize-y py-2")}
            maxLength={2000}
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            placeholder={kind === "issue" ? "For example: the parcel arrived but the dupatta was missing." : ""}
          />
        </div>
        {kind !== "issue" && (
          <div className="flex gap-3 rounded-lg border border-border bg-white p-3.5 text-[13px] leading-relaxed">
            <MapPin className="mt-0.5 h-[18px] w-[18px] shrink-0 text-[#ab3335]" strokeWidth={1.6} aria-hidden />
            <div className="min-w-0">
              <p className="font-semibold text-charcoal">Return at this address</p>
              <p className="mt-0.5 text-charcoal">
                {BRAND.name}, {BRAND.address}
              </p>
            </div>
          </div>
        )}
        {actions.returnsPolicy.policyNote && kind !== "issue" && (
          <p className="rounded-lg bg-sand/60 p-3 text-[12.5px] leading-relaxed">{actions.returnsPolicy.policyNote}</p>
        )}
        {error && (
          <p className="text-[13px] text-terracotta" role="alert">
            {error}
          </p>
        )}
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            disabled={busy}
            onClick={() => void submit()}
            className="inline-flex h-11 items-center justify-center rounded-full bg-[#ab3335] px-8 text-[14px] font-semibold text-white shadow-sm hover:bg-[#962a2c] disabled:opacity-60"
          >
            {busy ? "Sending…" : kind === "return" ? "Request return" : kind === "exchange" ? "Request exchange" : "Send to DOGRI"}
          </button>
          <Link
            href={`/account/orders/${encodeURIComponent(order.number)}`}
            className="inline-flex h-11 items-center justify-center rounded-full border border-border px-6 text-[14px] font-semibold hover:border-charcoal"
          >
            Back to order
          </Link>
        </div>
        <p className="text-[12px] text-muted">We usually reply within one working day. You&apos;ll see every reply in My Account.</p>
      </section>
    </div>
  );
}

export default function OrderHelpPage({ params }: { params: Promise<{ number: string }> }) {
  const { number } = use(params);
  return (
    <Suspense fallback={<PageLoader />}>
      <HelpInner number={number} />
    </Suspense>
  );
}
