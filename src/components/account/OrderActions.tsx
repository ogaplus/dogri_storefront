"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronRight, FileText, MessageSquareWarning, RefreshCcw, Repeat2, Truck } from "lucide-react";
import { InvoiceViewer } from "@/components/account/InvoiceViewer";
import { Modal } from "@/components/ui/Modal";
import { Spinner } from "@/components/ui/Loader";
import { fieldInput, fieldLabel } from "@/components/commerce/ui";
import { ApiError, api } from "@/lib/account-api";
import { CANCEL_REASONS, KIND_LABEL, STATUS_LABEL, STATUS_TONE } from "@/lib/concerns";
import { cn, formatDate, formatPrice } from "@/lib/utils";
import type { OrderDetail } from "@/types/account";

const actionBtn =
  "flex w-full items-center gap-3 rounded-lg border border-border bg-white px-4 py-3 text-left text-[13.5px] font-medium transition hover:border-charcoal hover:shadow-sm disabled:cursor-not-allowed disabled:opacity-50";

/**
 * Everything a customer can do with one order: see / download the invoice (preview
 * window), return or exchange after delivery, or raise any other concern. Cancelling lives in its
 * own panel (OrderCancelPanel) further down the page.
 */
export function OrderActions({ order }: { order: OrderDetail }) {
  const actions = order.actions;
  const [invoiceOpen, setInvoiceOpen] = useState(false);

  if (!actions) return null;
  const num = encodeURIComponent(order.number);

  return (
    <div id="order-actions" className="scroll-mt-28 space-y-3">
      {order.fulfilmentStatus === "cancelled" && (
        <div className="rounded-lg border border-terracotta/30 bg-terracotta/[0.04] p-4 text-[13px]" role="status">
          <p className="font-semibold">
            Cancelled
            {actions.cancelledAt ? ` on ${formatDate(actions.cancelledAt)}` : ""}
            {actions.cancelledBy === "customer" ? " by you" : actions.cancelledBy === "store" ? " by DOGRI" : ""}
          </p>
          {actions.cancelReason && <p className="mt-1">Reason: {actions.cancelReason}</p>}
        </div>
      )}

      <div className="grid gap-2">
        {actions.invoiceAvailable && (
          <button type="button" className={actionBtn} onClick={() => setInvoiceOpen(true)}>
            <FileText className="h-4 w-4 shrink-0" strokeWidth={1.6} aria-hidden />
            <span className="flex-1">View &amp; download invoice</span>
          </button>
        )}
        {actions.canReturn && (
          <Link href={`/account/orders/${num}/help?type=return`} className={actionBtn}>
            <RefreshCcw className="h-4 w-4 shrink-0" strokeWidth={1.6} aria-hidden />
            <span className="flex-1">
              Return items
              {actions.returnUntil && (
                <span className="block text-[11.5px] font-normal text-muted">Until {formatDate(actions.returnUntil)}</span>
              )}
            </span>
          </Link>
        )}
        {actions.canExchange && (
          <Link href={`/account/orders/${num}/help?type=exchange`} className={actionBtn}>
            <Repeat2 className="h-4 w-4 shrink-0" strokeWidth={1.6} aria-hidden />
            <span className="flex-1">
              Exchange for another size
              {actions.exchangeUntil && (
                <span className="block text-[11.5px] font-normal text-muted">Until {formatDate(actions.exchangeUntil)}</span>
              )}
            </span>
          </Link>
        )}
        <Link href={`/account/orders/${num}/help?type=issue`} className={actionBtn}>
          <MessageSquareWarning className="h-4 w-4 shrink-0" strokeWidth={1.6} aria-hidden />
          <span className="flex-1">Raise a concern</span>
        </Link>
      </div>

      {actions.refunds.length > 0 && (
        <div className="rounded-lg border border-border bg-white/60 p-4 text-[13px]">
          <p className="mb-2 font-semibold">Refunds</p>
          <ul className="space-y-1">
            {actions.refunds.map((r) => (
              <li key={r.number} className="flex justify-between gap-3">
                <span>
                  {r.number} · {r.status === "processed" ? "Sent" : r.status === "failed" ? "Being retried by our team" : "Processing"}
                </span>
                <span className="font-semibold">{formatPrice(r.amount)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {actions.concerns.length > 0 && (
        <div className="rounded-lg border border-border bg-white/60 p-4 text-[13px]">
          <p className="mb-2 font-semibold">Your requests for this order</p>
          <ul className="space-y-2">
            {actions.concerns.map((c) => (
              <li key={c.number}>
                <Link href={`/account/concerns/${c.number}`} className="flex items-center justify-between gap-3 hover:text-terracotta">
                  <span>
                    {KIND_LABEL[c.kind]} {c.number}
                    {c.unread && <span className="ml-2 inline-block h-2 w-2 rounded-full bg-terracotta align-middle" aria-label="New reply" />}
                  </span>
                  <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-semibold", STATUS_TONE[c.status])}>
                    {STATUS_LABEL[c.status]}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      <Modal open={invoiceOpen} onClose={() => setInvoiceOpen(false)} title="Invoice" className="max-w-[880px] bg-white">
        {invoiceOpen && <InvoiceViewer orderNumber={order.number} compact />}
      </Modal>
    </div>
  );
}

/**
 * Cancel before shipping, kept apart from the everyday actions so it is never clicked by
 * mistake. Says up front that cancelling is open only until the order ships; asks for a reason
 * inline (no pop-up), then refunds an online payment in full.
 */
export function OrderCancelPanel({ order, onChange }: { order: OrderDetail; onChange: (next: OrderDetail) => void }) {
  const actions = order.actions;
  const [cancelOpen, setCancelOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!actions) return null;
  if (message) {
    return (
      <p className="rounded-xl border border-success/40 bg-success/5 p-4 text-[13px]" role="status">
        {message}
      </p>
    );
  }
  if (!actions.canCancel) return null;
  const num = encodeURIComponent(order.number);
  const paidOnline = (order.amountPaid ?? 0) > 0;

  const cancel = async () => {
    if (!reason) {
      setError("Choose a reason.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await api<{ order: OrderDetail; refunded: boolean; refundPending: boolean }>(
        "POST",
        `/api/account/orders/${num}/cancel`,
        { reason, note: note.trim() || undefined }
      );
      onChange(res.order);
      setCancelOpen(false);
      setMessage(
        res.refunded
          ? "Your order is cancelled. The refund has been sent to your original payment method — banks usually take 5–7 working days."
          : res.refundPending
            ? "Your order is cancelled. Our team will process your refund shortly."
            : "Your order is cancelled."
      );
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Couldn't cancel the order. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-xl border border-border bg-white/70 p-4">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-sand">
          <Truck className="h-4 w-4" strokeWidth={1.6} aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[13.5px] font-semibold">Changed your mind?</p>
          <p className="mt-0.5 text-[12.5px] leading-relaxed">
            Cancellation is available until your order ships.
            {paidOnline ? ` The ${formatPrice(order.amountPaid ?? 0)} you paid online is refunded in full.` : ""}
          </p>
          {!cancelOpen && (
            <button
              type="button"
              onClick={() => setCancelOpen(true)}
              className="mt-2 inline-flex items-center gap-1 text-[13px] font-semibold text-terracotta underline-offset-4 hover:underline"
            >
              Cancel order <ChevronRight className="h-3.5 w-3.5" aria-hidden />
            </button>
          )}
        </div>
      </div>

      {cancelOpen && (
        <div className="mt-4 border-t border-border pt-4">
          <label className={fieldLabel} htmlFor="cancel-reason">
            Reason
          </label>
          <select
            id="cancel-reason"
            className={cn(fieldInput, "mb-3")}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          >
            <option value="">Choose a reason</option>
            {CANCEL_REASONS.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </select>
          <label className={fieldLabel} htmlFor="cancel-note">
            Anything else? (optional)
          </label>
          <textarea
            id="cancel-note"
            className={cn(fieldInput, "mb-3 h-20 resize-none py-2")}
            maxLength={250}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          {error && (
            <p className="mb-3 text-[12.5px] text-terracotta" role="alert">
              {error}
            </p>
          )}
          <div className="flex gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => void cancel()}
              className="inline-flex h-10 flex-1 items-center justify-center rounded-full bg-[#ab3335] px-5 text-[13.5px] font-semibold text-white hover:bg-[#962a2c] disabled:opacity-60"
            >
              {busy ? (
                <span className="inline-flex items-center gap-2">
                  <Spinner /> Cancelling
                </span>
              ) : (
                "Yes, cancel order"
              )}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setCancelOpen(false);
                setError(null);
              }}
              className="inline-flex h-10 flex-1 items-center justify-center rounded-full border border-border px-5 text-[13.5px] font-semibold hover:border-charcoal"
            >
              Keep order
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
