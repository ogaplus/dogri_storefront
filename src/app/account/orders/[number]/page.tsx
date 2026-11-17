"use client";

import Link from "next/link";
import { use, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
import { AddressText } from "@/components/account/AddressForm";
import { OrderProgress, StatusPill } from "@/components/account/OrderStatus";
import { SignInForm } from "@/components/account/SignInForm";
import { eyebrow, textAction } from "@/components/commerce/ui";
import { ApiError, api } from "@/lib/account-api";
import { BRAND } from "@/lib/constants";
import { formatDate, formatPrice } from "@/lib/utils";
import { useAccountStore } from "@/store/account-store";
import type { OrderDetail } from "@/types/account";

export default function OrderPage({ params }: { params: Promise<{ number: string }> }) {
  const { number } = use(params);
  const status = useAccountStore((s) => s.status);
  const placed = useSearchParams().get("placed") === "1";
  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (status !== "signed-in") return;
    api<OrderDetail>("GET", `/api/account/orders/${encodeURIComponent(number)}`)
      .then(setOrder)
      .catch((e) => setError(e instanceof ApiError ? e.message : "Couldn't load this order."));
  }, [status, number]);

  if (status === "loading") return <div className="container-premium py-16 text-center text-[13px] text-muted">Loading…</div>;
  if (status === "guest") {
    return (
      <div className="container-premium flex justify-center py-12">
        <SignInForm title="Sign in to see this order" />
      </div>
    );
  }
  if (error) {
    return (
      <div className="container-premium py-16">
        <p className="mb-4 text-[13px] text-terracotta">{error}</p>
        <Link href="/account" className={textAction}>
          Back to your orders
        </Link>
      </div>
    );
  }
  if (!order) return <div className="container-premium py-16 text-center text-[13px] text-muted">Loading order…</div>;

  const trackingHref = order.trackingUrl || null;

  return (
    <div className="container-premium py-8 md:py-12 max-w-5xl">
      <Link href="/account" className={textAction}>
        ← All orders
      </Link>

      {placed && (
        <div className="mt-6 flex gap-4 border border-success/50 bg-success/5 p-5" role="status">
          <CheckCircle2 className="h-6 w-6 shrink-0 text-success" strokeWidth={1.5} aria-hidden />
          <div>
            <p className="mb-1 font-serif text-[20px] tracking-[0.04em]">Thank you! Your order is placed.</p>
            <p className="text-[13px] leading-relaxed">
              We&apos;ve emailed a confirmation. Online payment is coming soon — our team will contact
              you shortly to confirm your order and complete the payment.
            </p>
          </div>
        </div>
      )}

      <div className="mb-6 mt-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-[26px] tracking-[0.04em] md:text-[32px]">Order {order.number}</h1>
          <p className={`${eyebrow} mt-2`}>Placed on {formatDate(order.createdAt)}</p>
        </div>
        <div className="flex gap-2">
          <StatusPill kind="order" status={order.fulfilmentStatus} />
          <StatusPill kind="payment" status={order.paymentStatus} />
        </div>
      </div>

      <div className="mb-8 border border-border bg-white/50 p-5">
        <OrderProgress status={order.fulfilmentStatus} />
        {(order.courierName || order.trackingNumber) && (
          <p className="mt-4 text-[13px]">
            {order.courierName && <>Courier: <span className="font-bold">{order.courierName}</span> · </>}
            {order.trackingNumber && <>Tracking no. <span className="font-bold">{order.trackingNumber}</span></>}
            {trackingHref && (
              <>
                {" "}
                ·{" "}
                <a href={trackingHref} target="_blank" rel="noreferrer" className="underline underline-offset-4 hover:text-terracotta">
                  Track shipment
                </a>
              </>
            )}
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1fr_320px] lg:gap-12">
        <ul className="divide-y divide-border border-y border-border">
          {order.items.map((item, i) => (
            <li key={i} className="flex gap-4 py-5">
              {item.imageUrl ? (
                // Snapshot taken when the order was placed.
                // eslint-disable-next-line @next/next/no-img-element
                <img src={item.imageUrl} alt={item.title} className="h-[100px] w-20 shrink-0 bg-sand object-cover" />
              ) : (
                <span className="h-[100px] w-20 shrink-0 bg-sand" />
              )}
              <div className="flex-1 min-w-0">
                {item.handle ? (
                  <Link href={`/products/${item.handle}`} className="text-[11.5px] uppercase leading-snug tracking-[0.14em] hover:text-terracotta">
                    {item.title}
                  </Link>
                ) : (
                  <p className="text-[11.5px] uppercase leading-snug tracking-[0.14em]">{item.title}</p>
                )}
                <p className="mt-1 text-[12px] text-muted">
                  Size {item.size} · Qty {item.quantity} · {formatPrice(item.unitPrice)} each
                </p>
              </div>
              <p className="text-[13px] font-semibold">{formatPrice(item.lineTotal)}</p>
            </li>
          ))}
        </ul>

        <aside className="space-y-6">
          <div className="bg-sand/60 p-5">
            <h2 className="mb-4 font-serif text-[20px] tracking-[0.05em]">Summary</h2>
            <dl className="space-y-2.5 text-[13px]">
              <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatPrice(order.subtotal)}</dd></div>
              <div className="flex justify-between">
                <dt>Shipping</dt>
                <dd>{order.shippingAmount === 0 ? "Free" : formatPrice(order.shippingAmount)}</dd>
              </div>
              {order.discountAmount > 0 && (
                <div className="flex justify-between text-terracotta">
                  <dt>Discount{order.couponCode ? ` (${order.couponCode})` : ""}</dt>
                  <dd>-{formatPrice(order.discountAmount)}</dd>
                </div>
              )}
              {order.taxAmount > 0 && (
                <div className="flex justify-between"><dt>Tax</dt><dd>{formatPrice(order.taxAmount)}</dd></div>
              )}
              <div className="flex justify-between border-t border-border pt-3 text-[15px] font-semibold">
                <dt>Total</dt>
                <dd>{formatPrice(order.total)}</dd>
              </div>
            </dl>
          </div>
          <div>
            <h2 className="mb-2 text-[10.5px] uppercase tracking-[0.24em] text-muted">Delivery address</h2>
            <AddressText address={order.shippingAddress} />
          </div>
          <p className="text-[11.5px] leading-relaxed text-muted">
            Questions about this order? Call {BRAND.phone} or email {BRAND.email} and mention{" "}
            {order.number}.
          </p>
        </aside>
      </div>
    </div>
  );
}
