import { formatPrice } from "@/lib/utils";
import type { OrderDetail, OrderPaymentEntry, OrderRefundEntry } from "@/types/account";

const WHEN = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

const METHOD_LABEL: Record<string, string> = {
  upi: "UPI",
  card: "Card",
  netbanking: "Net banking",
  wallet: "Wallet",
  cod: "Cash on delivery",
  bank_transfer: "Bank transfer",
  other: "Other",
};

function when(value: string | null | undefined): string {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : WHEN.format(date);
}

function cap(value: string): string {
  return value ? value.charAt(0).toUpperCase() + value.slice(1) : value;
}

function methodLabel(method: string): string {
  return METHOD_LABEL[method] ?? cap(method);
}

function methodLine(p: OrderPaymentEntry): string {
  if (p.method === "upi") return p.vpa ? `UPI ID ${p.vpa}` : "";
  if (p.method === "card") {
    const kind = [p.cardNetwork, p.cardType ? `${p.cardType} card` : "card"].filter(Boolean).join(" ");
    const last4 = p.cardLast4 ? ` ending ${p.cardLast4}` : "";
    const issuer = p.cardIssuer ? ` · ${p.cardIssuer}` : "";
    return `${cap(kind)}${last4}${issuer}`;
  }
  if (p.method === "netbanking") return p.bank ? `Bank: ${p.bank}` : "";
  if (p.method === "wallet") return p.wallet ? `Wallet: ${cap(p.wallet)}` : "";
  return "";
}

function refundNote(r: OrderRefundEntry): string {
  if (r.status === "processed") {
    const at = when(r.processedAt ?? r.createdAt);
    return `Sent${at ? ` on ${at}` : ""}. Banks usually show it within 5–7 working days.`;
  }
  const at = when(r.createdAt);
  return `Started${at ? ` on ${at}` : ""}. It will reach your ${methodLabel(r.method)} shortly.`;
}

export function PaymentInfo({ order }: { order: OrderDetail }) {
  const log = order.paymentLog;
  if (!log) return null;
  const payments = log.payments ?? [];
  const refunds = log.refunds ?? [];
  if (payments.length === 0 && refunds.length === 0) return null;

  return (
    <div className="mt-2.5 space-y-3 text-[13px] leading-relaxed">
      {payments.map((p) => {
        const line = methodLine(p);
        return (
          <div key={p.number || p.reference || p.paidAt || String(p.amount)}>
            {payments.length > 1 && (
              <p className="font-semibold">
                {formatPrice(Number(p.amount))} by {methodLabel(p.method)}
              </p>
            )}
            {line && <p className="break-all">{line}</p>}
            {p.paidAt && <p className="text-muted">Paid on {when(p.paidAt)}</p>}
            {p.reference && (
              <p className="text-[12px] text-muted">
                Transaction ID <span className="select-all break-all font-mono text-charcoal">{p.reference}</span>
              </p>
            )}
          </div>
        );
      })}
      {refunds.map((r) => (
        <div key={r.number || r.reference || r.createdAt} className="border-t border-border pt-3">
          <p className="font-semibold text-terracotta">
            {formatPrice(Number(r.amount))} {r.status === "processed" ? "refunded" : "refund in progress"} to your{" "}
            {methodLabel(r.method)}
          </p>
          <p className="text-muted">{refundNote(r)}</p>
          {r.reference && (
            <p className="text-[12px] text-muted">
              Refund ID <span className="select-all break-all font-mono text-charcoal">{r.reference}</span>
            </p>
          )}
        </div>
      ))}
    </div>
  );
}
