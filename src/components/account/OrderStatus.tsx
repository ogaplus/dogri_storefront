import { ORDER_STATUS_LABEL, PAYMENT_STATUS_LABEL } from "@/lib/account-api";
import { cn } from "@/lib/utils";

export function StatusPill({ kind, status }: { kind: "order" | "payment"; status: string }) {
  const label = (kind === "order" ? ORDER_STATUS_LABEL : PAYMENT_STATUS_LABEL)[status] ?? status;
  const tone =
    status === "delivered" || status === "paid"
      ? "bg-success text-white"
      : status === "cancelled" || status === "failed" || status === "returned" || status === "refunded"
        ? "bg-terracotta text-white"
        : status === "shipped"
          ? "bg-charcoal text-ivory"
          : "bg-beige text-charcoal";
  return (
    <span className={cn("inline-flex px-2.5 py-1 text-[9.5px] font-bold uppercase leading-none tracking-[0.16em]", tone)}>{label}</span>
  );
}

const STEPS = ["unfulfilled", "packed", "shipped", "delivered"] as const;

/** Placed → Packed → Shipped → Delivered (or a cancelled / returned note). */
export function OrderProgress({ status }: { status: string }) {
  if (status === "cancelled" || status === "returned") {
    return (
      <p className="text-[13px] text-terracotta">
        This order was {status === "cancelled" ? "cancelled" : "returned"}.
      </p>
    );
  }
  const current = Math.max(STEPS.indexOf(status as (typeof STEPS)[number]), 0);
  return (
    <ol className="grid grid-cols-4 gap-2" aria-label="Order progress">
      {STEPS.map((step, i) => (
        <li key={step} className="flex flex-col gap-2">
          <span className={cn("h-[3px]", i <= current ? "bg-success" : "bg-border")} />
          <span className={cn("text-[11px] uppercase tracking-[0.14em]", i <= current ? "font-bold" : "text-muted")}>{ORDER_STATUS_LABEL[step]}</span>
        </li>
      ))}
    </ol>
  );
}
