"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ChevronDown, ChevronUp, RotateCcw, ShoppingBag } from "lucide-react";
import { prefetchAccount } from "@/lib/account-api";
import { sizeLabel } from "@/lib/sizes";
import { whatsappChatHref } from "@/lib/whatsapp";
import { cn, formatDate, formatPrice } from "@/lib/utils";
import { useCartStore } from "@/store/cart-store";
import { useUIStore } from "@/store/ui-store";
import type { ProductLine } from "@/types";
import type { OrderRow } from "@/types/account";

const shortDate = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "long" });

/** The big line at the top of the card: "Delivered 29 November", "On the way", … */
function headline(order: OrderRow): { title: string; note: string; tone: "ok" | "warn" | "plain" } {
  const a = order.actions;
  switch (order.fulfilmentStatus) {
    case "delivered":
      return {
        title: a?.deliveredAt ? `Delivered ${shortDate(a.deliveredAt)}` : "Delivered",
        note: "Your package was delivered",
        tone: "ok",
      };
    case "shipped":
      return {
        title: "On the way",
        note: order.courierName ? `Shipped with ${order.courierName}` : "Your package has left our studio",
        tone: "plain",
      };
    case "packed":
      return { title: "Packed and ready to ship", note: "It leaves our studio soon", tone: "plain" };
    case "cancelled": {
      const refund = a?.refunds?.[0];
      return {
        title: a?.cancelledAt ? `Cancelled ${shortDate(a.cancelledAt)}` : "Cancelled",
        note: refund
          ? refund.status === "processed"
            ? `Refund of ${formatPrice(refund.amount)} sent to your original payment method`
            : `Refund of ${formatPrice(refund.amount)} is on its way`
          : a?.cancelledBy === "customer"
            ? "You cancelled this order"
            : a?.cancelReason
              ? `Reason: ${a.cancelReason}`
              : "This order was cancelled",
        tone: "warn",
      };
    }
    case "returned":
      return { title: "Returned", note: "This order was returned to us", tone: "warn" };
    default:
      return {
        title: "Order placed",
        note: order.paymentMethod === "cod" ? "We're preparing your order · Cash on delivery" : "We're preparing your order",
        tone: "plain",
      };
  }
}

/** "Return or exchange: eligible till 9 December" / "Return window closed on 22 August". */
function windowLine(order: OrderRow, now: number): { text: string; open: boolean } | null {
  const a = order.actions;
  if (!a || order.fulfilmentStatus !== "delivered") return null;
  const policy = a.returnsPolicy;
  if (!policy?.returnsEnabled && !policy?.exchangeEnabled) return null;
  const until = [a.returnUntil, a.exchangeUntil].filter(Boolean).map((d) => new Date(d as string).getTime());
  if (until.length === 0) return null;
  const last = Math.max(...until);
  const open = (a.canReturn || a.canExchange) && last > now;
  if (open) {
    const what = a.canReturn && a.canExchange ? "Return or exchange" : a.canReturn ? "Return" : "Exchange";
    return { text: `${what}: eligible till ${formatDate(new Date(last))}`, open: true };
  }
  return { text: `Return window closed on ${formatDate(new Date(last))}`, open: false };
}

interface Action {
  key: string;
  label: string;
  href: string;
  external?: boolean;
  primary?: boolean;
}

/** Everything the customer can do with this order right now, most useful first. */
function actionsFor(order: OrderRow, now: number): Action[] {
  const a = order.actions;
  const n = encodeURIComponent(order.number);
  const base = `/account/orders/${n}`;
  const list: Action[] = [];
  const delivered = order.fulfilmentStatus === "delivered";
  const win = windowLine(order, now);
  const openConcern = a?.concerns?.find((c) => !["resolved", "closed", "rejected"].includes(c.status));

  if (order.trackingUrl && (order.fulfilmentStatus === "shipped" || order.fulfilmentStatus === "packed")) {
    list.push({ key: "track", label: "Track package", href: order.trackingUrl, external: true, primary: true });
  }
  if (openConcern) {
    list.push({
      key: "concern",
      label: openConcern.unread ? `View reply · ${openConcern.number}` : `View request ${openConcern.number}`,
      href: `/account/concerns/${encodeURIComponent(openConcern.number)}`,
      primary: list.length === 0,
    });
  }
  const active = order.fulfilmentStatus === "unfulfilled" || order.fulfilmentStatus === "packed" || order.fulfilmentStatus === "shipped";
  if (active && !order.trackingUrl) list.push({ key: "status", label: "Track order", href: base, primary: list.length === 0 });
  if (a?.canCancel) list.push({ key: "cancel", label: "Cancel order", href: `${base}#order-actions` });
  if (delivered && a?.canReturn && a?.canExchange) {
    list.push({ key: "return", label: "Return or replace items", href: `${base}/help?type=return` });
  } else if (delivered && a?.canReturn) {
    list.push({ key: "return", label: "Return items", href: `${base}/help?type=return` });
  } else if (delivered && a?.canExchange) {
    list.push({ key: "exchange", label: "Exchange for another size", href: `${base}/help?type=exchange` });
  }
  if (delivered && win && !win.open) {
    list.push({ key: "support", label: "Get product support", href: `${base}/help?type=issue`, primary: list.length === 0 });
  }
  if (a?.invoiceAvailable) list.push({ key: "invoice", label: "Download invoice", href: `${base}/invoice` });
  if (!(delivered && win && !win.open)) {
    list.push({ key: "help", label: "Problem with order", href: `${base}/help?type=issue` });
  }
  list.push({
    key: "whatsapp",
    label: "Chat with us on WhatsApp",
    href: whatsappChatHref(`Hi, I have a question about my order ${order.number}`),
    external: true,
  });
  list.push({ key: "details", label: "View order details", href: base });
  // The first button is always the highlighted one.
  if (list.length && !list.some((x) => x.primary)) list[0] = { ...list[0], primary: true };
  return list;
}

/** "Buy it again": straight into the bag in the same size when it's in stock, else the product page. */
function useBuyAgain() {
  const router = useRouter();
  const addItem = useCartStore((s) => s.addItem);
  const openCartDrawer = useUIStore((s) => s.openCartDrawer);
  const [busy, setBusy] = useState<string | null>(null);
  const buy = async (handle: string, size: string) => {
    setBusy(`${handle}:${size}`);
    try {
      const res = await fetch(`/api/products/lines?handles=${encodeURIComponent(handle)}`);
      const line = res.ok ? ((await res.json()) as { items: ProductLine[] }).items[0] : undefined;
      const option = line?.options.find((o) => o.code === size && o.availability === "In Stock");
      if (!line || !option) {
        router.push(`/products/${encodeURIComponent(handle)}`);
        return;
      }
      addItem({ product: line, option, allOptions: line.options });
      openCartDrawer(`${handle}:${size}`);
    } catch {
      router.push(`/products/${encodeURIComponent(handle)}`);
    } finally {
      setBusy(null);
    }
  };
  return { buy, busy };
}

const btnBase =
  "inline-flex h-9 items-center justify-center whitespace-nowrap rounded-full px-4 text-[13px] font-medium transition-colors";
const btnPrimary = "bg-terracotta text-white hover:bg-terracotta-dark";
const btnSecondary = "border border-charcoal/20 bg-white hover:border-charcoal";

function ActionButton({ action }: { action: Action }) {
  const cls = cn(btnBase, action.primary ? btnPrimary : btnSecondary);
  if (action.external) {
    return (
      <a href={action.href} target="_blank" rel="noopener noreferrer" className={cls}>
        {action.label}
      </a>
    );
  }
  return (
    <Link href={action.href} className={cls}>
      {action.label}
    </Link>
  );
}

/** "More" pill: the rest of the order's actions in a small menu under it. */
function MoreMenu({ actions }: { actions: Action[] }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);
  if (actions.length === 0) return null;
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((o) => !o)}
        className={cn(btnBase, btnSecondary, "gap-1 pr-3")}
      >
        More
        {open ? <ChevronUp className="h-4 w-4" aria-hidden /> : <ChevronDown className="h-4 w-4" aria-hidden />}
      </button>
      {open && (
        <ul
          role="menu"
          className="absolute left-0 top-full z-20 mt-1.5 min-w-[220px] overflow-hidden rounded-xl border border-border bg-white py-1.5 shadow-[0_14px_34px_-16px_rgba(46,36,34,0.35)]"
        >
          {actions.map((action) => (
            <li key={action.key} role="none">
              {action.external ? (
                <a
                  role="menuitem"
                  href={action.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block px-4 py-2 text-[13px] hover:bg-sand"
                >
                  {action.label}
                </a>
              ) : (
                <Link role="menuitem" href={action.href} className="block px-4 py-2 text-[13px] hover:bg-sand">
                  {action.label}
                </Link>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Order photo snapshot; a missing or broken photo shows a quiet placeholder, never alt text. */
function OrderPhoto({ src, alt }: { src: string; alt: string }) {
  const [broken, setBroken] = useState(false);
  if (!src || broken) {
    return (
      <span className="grid h-full w-full place-items-center text-charcoal/30" aria-label={alt} role="img">
        <ShoppingBag className="h-6 w-6" strokeWidth={1.4} />
      </span>
    );
  }
  return (
    // Order photos are snapshots taken when the order was placed.
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={alt} className="h-full w-full object-cover" loading="lazy" onError={() => setBroken(true)} />
  );
}

/** Ship-to name with the full address in a small pop-over (click or hover). */
function ShipTo({ order }: { order: OrderRow }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);
  const a = order.shipTo;
  if (!a?.name) return <span>—</span>;
  return (
    <div ref={ref} className="relative" onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="inline-flex max-w-full items-center gap-1 text-terracotta hover:underline"
      >
        <span className="truncate">{a.name}</span>
        <ChevronDown className="h-3.5 w-3.5 shrink-0" strokeWidth={2.2} aria-hidden />
      </button>
      {open && (
        <div className="absolute left-0 top-full z-20 w-64 pt-2">
          <div className="rounded-lg border border-border bg-white p-3.5 text-[12.5px] normal-case leading-relaxed tracking-normal text-charcoal shadow-[0_12px_30px_-12px_rgba(46,36,34,0.35)]">
            <p className="font-semibold">{a.name}</p>
            <p>
              {[a.line1, a.line2].filter(Boolean).join(", ")}
              <br />
              {[a.city, a.state].filter(Boolean).join(", ")} {a.pincode}
            </p>
            {a.phone && <p className="mt-1 text-muted">Phone: {a.phone}</p>}
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * One order in "Your Orders" (compact card): facts strip, then the status with this
 * order's buttons right under it, then its pieces in a tidy grid.
 */
export function OrderCard({ order }: { order: OrderRow }) {
  const { buy, busy } = useBuyAgain();
  const [now] = useState(() => Date.now());
  const head = headline(order);
  const win = windowLine(order, now);
  // "View order details" already sits in the strip above.
  const actions = actionsFor(order, now).filter((a) => a.key !== "details");
  const main = actions.slice(0, 3);
  const rest = actions.slice(3);
  const items = order.items ?? order.previews.map((p, i) => ({ lineNumber: i + 1, title: p.title, imageUrl: p.imageUrl, handle: null, size: "", quantity: 1 }));
  const extra = Math.max(0, order.itemCount - items.reduce((n, i) => n + i.quantity, 0));
  const base = `/account/orders/${encodeURIComponent(order.number)}`;
  const prefetchDetail = () => prefetchAccount(`/api/account/orders/${encodeURIComponent(order.number)}`);
  const label = "text-[11px] uppercase tracking-[0.08em] text-muted";

  return (
    <article
      className="rounded-xl border border-border bg-white"
      onMouseEnter={prefetchDetail}
      onFocusCapture={prefetchDetail}
      onTouchStart={prefetchDetail}
    >
      {/* Facts strip */}
      <div className="flex flex-wrap items-start gap-x-8 gap-y-3 rounded-t-xl border-b border-border px-4 py-3 text-[12.5px] sm:px-5">
        <div>
          <p className={label}>Order placed</p>
          <p className="mt-0.5">{formatDate(order.createdAt)}</p>
        </div>
        <div>
          <p className={label}>Total</p>
          <p className="mt-0.5 font-semibold">{formatPrice(order.total)}</p>
        </div>
        <div className="min-w-0 max-w-[45%] sm:max-w-none">
          <p className={label}>Ship to</p>
          <div className="mt-0.5">
            <ShipTo order={order} />
          </div>
        </div>
        <div className="ml-auto min-w-0 text-left sm:text-right">
          <p className={label}>Order # {order.number}</p>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 sm:justify-end">
            <Link href={base} className="text-terracotta hover:underline">
              View order details
            </Link>
            {order.actions?.invoiceAvailable && (
              <>
                <span className="text-border" aria-hidden>
                  |
                </span>
                <Link href={`${base}/invoice`} className="text-terracotta hover:underline">
                  Invoice
                </Link>
              </>
            )}
          </p>
        </div>
      </div>

      <div className="p-4 sm:p-5">
        {/* Status + this order's buttons, together */}
        <h3
          className={cn(
            "text-[17px] font-bold leading-tight",
            head.tone === "ok" && "text-success",
            head.tone === "warn" && "text-terracotta"
          )}
        >
          {head.title}
        </h3>
        <p className="mt-0.5 text-[13px] text-muted">{head.note}</p>
        {win && (
          <p className={cn("mt-1 text-[12.5px]", win.open ? "font-medium text-charcoal" : "text-muted")}>{win.text}</p>
        )}
        <div className="mt-3.5 flex flex-wrap items-center gap-2">
          {main.map((action) => (
            <ActionButton key={action.key} action={action} />
          ))}
          <MoreMenu actions={rest} />
        </div>

        {/* The pieces */}
        <ul className="mt-5 grid gap-x-6 gap-y-4 border-t border-border pt-5 sm:grid-cols-2">
          {items.map((item) => {
            const href = item.handle ? `/products/${item.handle}` : base;
            const key = `${item.handle}:${item.size}`;
            return (
              <li key={item.lineNumber} className="flex min-w-0 gap-3.5">
                <Link href={href} className="block h-[92px] w-[72px] shrink-0 overflow-hidden rounded-md bg-sand">
                  <OrderPhoto src={item.imageUrl} alt={item.title} />
                </Link>
                <div className="flex min-w-0 flex-1 flex-col">
                  <Link href={href} className="line-clamp-2 text-[13.5px] font-medium leading-snug hover:text-terracotta">
                    {item.title}
                  </Link>
                  {item.size && (
                    <p className="mt-0.5 text-[12.5px] text-muted">
                      Size {sizeLabel(item.size)} · Qty {item.quantity}
                    </p>
                  )}
                  {item.handle && item.size && (
                    <button
                      type="button"
                      disabled={busy === key}
                      onClick={() => void buy(item.handle as string, item.size)}
                      className="mt-2 inline-flex h-8 items-center gap-1.5 self-start rounded-full border border-terracotta/40 px-3 text-[12.5px] font-medium text-terracotta transition hover:bg-terracotta hover:text-white disabled:opacity-60"
                    >
                      <RotateCcw className="h-3.5 w-3.5" strokeWidth={2} aria-hidden />
                      {busy === key ? "Adding…" : "Buy it again"}
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
        {extra > 0 && (
          <Link href={base} className="mt-4 inline-flex items-center gap-1.5 text-[13px] text-terracotta hover:underline">
            <ShoppingBag className="h-3.5 w-3.5" aria-hidden /> +{extra} more {extra === 1 ? "piece" : "pieces"} in this order
          </Link>
        )}
      </div>
    </article>
  );
}
