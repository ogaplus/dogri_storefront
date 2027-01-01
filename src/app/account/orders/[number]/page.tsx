"use client";

import { sizeLabel } from "@/lib/sizes";
import Link from "next/link";
import { use, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
import { AddressText } from "@/components/account/AddressForm";
import { OrderActions, OrderCancelPanel } from "@/components/account/OrderActions";
import { PaymentInfo } from "@/components/account/PaymentDetails";
import { OrderProgress, StatusPill } from "@/components/account/OrderStatus";
import { TrackingTimeline } from "@/components/account/TrackingTimeline";
import { SignInForm } from "@/components/account/SignInForm";
import { btnPrimary, eyebrow, textAction } from "@/components/commerce/ui";
import { ApiError, loadAccount, peekAccount } from "@/lib/account-api";
import { useRefreshTick } from "@/lib/use-refresh-tick";
import { payForOrder } from "@/lib/razorpay";
import { trackPurchase } from "@/lib/tracking";
import { BRAND, COD_FEE_LABEL } from "@/lib/constants";
import { formatDate, formatPrice } from "@/lib/utils";
import { useAccountStore } from "@/store/account-store";
import type { OrderDetail } from "@/types/account";
import { PageLoader } from "@/components/ui/Loader";

const PAID_VIA: Record<string, string> = {
  upi: "UPI",
  card: "Card",
  netbanking: "Net banking",
  wallet: "Wallet",
  bank_transfer: "Bank transfer",
};

export default function OrderPage({ params }: { params: Promise<{ number: string }> }) {
  const { number } = use(params);
  const status = useAccountStore((s) => s.status);
  const signedInEmail = useAccountStore((s) => s.customer?.email);
  const refreshAccount = useAccountStore((s) => s.refresh);
  const signOut = useAccountStore((s) => s.signOut);
  const placed = useSearchParams().get("placed") === "1";
  const detailPath = `/api/account/orders/${encodeURIComponent(number)}`;
  const [order, setOrder] = useState<OrderDetail | null>(() => peekAccount<OrderDetail>(detailPath) ?? null);
  const [error, setError] = useState<{ notFound: boolean; message: string } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [paying, setPaying] = useState(false);
  const [payMessage, setPayMessage] = useState<string | null>(null);

  const pay = async () => {
    if (!order) return;
    setPaying(true);
    setPayMessage(null);
    try {
      const result = await payForOrder(order.number);
      if (result.status === "paid") {
        setOrder(result.order);
        trackPurchase(result.order);
        setPayMessage("Payment received. Thank you!");
        // A paid checkout gets its real order number: show it in the address bar too.
        if (result.order.number !== number) {
          window.history.replaceState(null, "", `/account/orders/${encodeURIComponent(result.order.number)}`);
        }
      } else if (result.status === "failed") {
        setPayMessage(result.message);
      }
    } catch (e) {
      setPayMessage(e instanceof ApiError ? e.message : "Couldn't start the payment. Please try again.");
    } finally {
      setPaying(false);
    }
  };

  // Re-read when the shopper comes back to the tab (status changed in the admin panel).
  const refreshTick = useRefreshTick();
  const isGuest = status === "guest";
  useEffect(() => {
    if (isGuest) return;
    let alive = true;
    let retry: ReturnType<typeof setTimeout> | undefined;
    const load = (triesLeft: number) => {
      loadAccount<OrderDetail>(detailPath)
        .then((next) => alive && (setOrder(next), setError(null)))
        .catch((e) => {
          if (!alive) return;
          const code = e instanceof ApiError ? e.status : 0;
          if (code === 401) {
            if (useAccountStore.getState().status === "signed-in") void refreshAccount();
            return;
          }
          if (triesLeft > 0 && (code === 0 || code >= 500)) {
            retry = setTimeout(() => load(triesLeft - 1), 1200);
            return;
          }
          setError({
            notFound: code === 404,
            message: e instanceof ApiError ? e.message : "Couldn't load this order.",
          });
        });
    };
    load(2);
    return () => {
      alive = false;
      clearTimeout(retry);
    };
  }, [isGuest, detailPath, refreshTick, attempt, refreshAccount]);

  if (status === "loading" && !order) return <PageLoader />;
  if (status === "guest") {
    return (
      <div className="container-premium flex justify-center py-12">
        <SignInForm title="Sign in to see this order" />
      </div>
    );
  }
  if (error && !order) {
    return (
      <div className="container-premium py-16">
        <p className="mb-4 text-[13px] text-terracotta" role="alert">
          {error.notFound
            ? `Order ${number} is not in the account you are signed in with${signedInEmail ? ` (${signedInEmail})` : ""}. Sign in with the email address that received the order email.`
            : error.message}
        </p>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
          <button
            type="button"
            className={`${btnPrimary} flex h-11 items-center px-8`}
            onClick={() => {
              setError(null);
              if (error.notFound) void signOut();
              else setAttempt((n) => n + 1);
            }}
          >
            {error.notFound ? "Use another email" : "Try again"}
          </button>
          <Link href="/account" className={`${textAction} whitespace-nowrap`}>
            Back to your orders
          </Link>
        </div>
      </div>
    );
  }
  if (!order) return <div className="container-premium py-16 text-center text-[13px] text-muted">Loading order…</div>;

  const trackingHref = order.trackingUrl || null;
  const itemCount = order.items.reduce((sum, item) => sum + item.quantity, 0);
  const onlinePayment = order.paymentLog?.payments.find((p) => p.method !== "cod");
  const paidVia = onlinePayment ? PAID_VIA[onlinePayment.method] ?? "" : "";

  return (
    <div className="container-premium py-8 md:py-12 max-w-5xl">
      <nav aria-label="Breadcrumb" className="text-[12.5px]">
        <Link href="/account" className="hover:text-terracotta hover:underline">My Account</Link>
        <span className="mx-1.5 text-muted">›</span>
        <Link href="/account?tab=orders" className="hover:text-terracotta hover:underline">My Orders</Link>
        <span className="mx-1.5 text-muted">›</span>
        <span className="text-terracotta">{order.number}</span>
      </nav>

      {order.awaitingPayment && (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border border-terracotta/50 bg-terracotta/[0.05] p-5" role="status">
          <div>
            <p className="mb-1 font-serif text-[20px] tracking-[0.04em]">
              Pay {formatPrice(order.paymentDue ?? 0)} to confirm your order
            </p>
            <p className="text-[13px] leading-relaxed">
              {order.paymentMethod === "cod"
                ? "This is the advance; the rest is paid in cash on delivery. "
                : ""}
              {order.paymentExpiresAt
                ? `Please pay by ${new Date(order.paymentExpiresAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}, after that the order is cancelled.`
                : ""}
            </p>
          </div>
          <button type="button" className={`${btnPrimary} h-11 px-8`} disabled={paying} onClick={() => void pay()}>
            {paying ? "Opening…" : "Pay now"}
          </button>
        </div>
      )}
      {payMessage && (
        <p className="mt-3 text-[13px]" role="status">
          {payMessage}
        </p>
      )}

      {placed && !order.awaitingPayment && (
        <div className="mt-6 flex gap-4 border border-success/50 bg-success/5 p-5" role="status">
          <CheckCircle2 className="h-6 w-6 shrink-0 text-success" strokeWidth={1.5} aria-hidden />
          <div>
            <p className="mb-1 font-serif text-[20px] tracking-[0.04em]">Thank you! Your order is placed.</p>
            <p className="text-[13px] leading-relaxed">
              We&apos;ve emailed a confirmation.
              {order.paymentStatus === "paid" || (order.amountPaid ?? 0) > 0
                ? " Your payment is received."
                : order.paymentMethod === "cod"
                  ? " Please keep the cash ready on delivery."
                  : " Our team will contact you shortly to complete the payment."}
            </p>
          </div>
        </div>
      )}

      {/* Status first: where the order is now */}
      <div className="mt-6 rounded-2xl border border-border bg-white px-5 py-5 md:px-7">
        <OrderProgress status={order.fulfilmentStatus} />
      </div>

      {/* Header: order, where it goes, how it was paid */}
      <section className="mt-4 overflow-hidden rounded-2xl border border-border bg-white">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border px-5 py-5 md:px-7">
          <div>
            <h1 className="font-serif text-[26px] tracking-[0.03em] md:text-[30px]">Order {order.number}</h1>
            <p className="mt-1 text-[13px] text-muted">
              Placed on {formatDate(order.createdAt)} · {itemCount} {itemCount === 1 ? "item" : "items"} ·{" "}
              <span className="font-semibold text-charcoal">{formatPrice(order.total)}</span>
            </p>
          </div>
          <div className="flex gap-2">
            <StatusPill kind="order" status={order.fulfilmentStatus} />
            {!(order.fulfilmentStatus === "cancelled" && order.paymentStatus === "pending") && (
              <StatusPill kind="payment" status={order.paymentStatus} />
            )}
          </div>
        </div>
        <div className="grid divide-y divide-border md:grid-cols-3 md:divide-x md:divide-y-0">
          <div className="px-5 py-4 md:px-7">
            <p className={`${eyebrow} mb-2`}>Delivering to</p>
            <AddressText address={order.shippingAddress} />
          </div>
          <div className="px-5 py-4 md:px-7">
            <p className={`${eyebrow} mb-2`}>Payment</p>
            <p className="text-[13px] font-semibold">
              {order.paymentMethod === "cod" ? "Cash on delivery" : order.paymentMethod === "prepaid" ? "Paid online" : "—"}
              {paidVia ? <span className="font-normal text-muted"> · {paidVia}</span> : null}
            </p>
            <p className="mt-1 text-[13px] text-muted">
              {(order.amountPaid ?? 0) > 0 ? `${formatPrice(order.amountPaid ?? 0)} received` : order.paymentMethod === "cod" && order.fulfilmentStatus !== "cancelled" ? `${formatPrice(order.total - (order.codAdvanceAmount ?? 0))} to pay on delivery` : ""}
            </p>
            <PaymentInfo order={order} />
            {order.gstin && <p className="mt-1 text-[12.5px]">GSTIN {order.gstin}</p>}
          </div>
          <div className="px-5 py-4 md:px-7">
            <p className={`${eyebrow} mb-2`}>Shipment</p>
            {order.courierName || order.trackingNumber ? (
              <>
                <p className="text-[13px] font-semibold">{order.courierName || "Courier"}</p>
                {order.trackingNumber && <p className="mt-1 text-[13px] text-muted">Tracking no. {order.trackingNumber}</p>}
                {trackingHref && (
                  <a
                    href={trackingHref}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-2 inline-flex h-8 items-center rounded-full border border-charcoal/25 px-3 text-[12.5px] font-semibold hover:border-charcoal"
                  >
                    Track shipment →
                  </a>
                )}
                <TrackingTimeline shipments={order.shipments} />
              </>
            ) : (
              <p className="text-[13px] text-muted">
                {order.fulfilmentStatus === "cancelled" ? "Not shipped — order cancelled." : "We'll add the courier and tracking number once it ships."}
              </p>
            )}
          </div>
        </div>
      </section>


      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[1fr_340px] lg:gap-8">
        <div className="space-y-6">
          {/* Items */}
          <section className="rounded-2xl border border-border bg-white">
            <h2 className="border-b border-border px-5 py-4 text-[15px] font-semibold md:px-7">
              Items in this order
            </h2>
            <ul className="divide-y divide-border">
              {order.items.map((item, i) => {
                const wrapped = order.giftWrapDetail?.items?.some((g) => g.line === i + 1);
                return (
                  <li key={i} className="flex gap-4 px-5 py-5 md:px-7">
                    {item.imageUrl ? (
                      // Snapshot taken when the order was placed.
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={item.imageUrl} alt={item.title} className="h-[110px] w-[88px] shrink-0 rounded-md bg-sand object-cover" />
                    ) : (
                      <span className="h-[110px] w-[88px] shrink-0 rounded-md bg-sand" />
                    )}
                    <div className="min-w-0 flex-1">
                      {item.handle ? (
                        <Link href={`/products/${item.handle}`} className="text-[12px] uppercase leading-snug tracking-[0.14em] hover:text-terracotta">
                          {item.title}
                        </Link>
                      ) : (
                        <p className="text-[12px] uppercase leading-snug tracking-[0.14em]">{item.title}</p>
                      )}
                      <div className="mt-2 flex flex-wrap gap-1.5 text-[12px]">
                        <span className="rounded-md border border-charcoal/15 px-2 py-1">Size: <b>{sizeLabel(item.size)}</b></span>
                        <span className="rounded-md border border-charcoal/15 px-2 py-1">Qty: <b>{item.quantity}</b></span>
                        {wrapped && <span className="rounded-md bg-terracotta/10 px-2 py-1 font-semibold text-terracotta">🎁 Gift wrapped</span>}
                      </div>
                      <p className="mt-2 text-[12px] text-muted">{formatPrice(item.unitPrice)} each</p>
                      {item.handle && order.fulfilmentStatus !== "cancelled" && (
                        <Link
                          href={`/products/${item.handle}`}
                          className="mt-3 inline-flex h-8 items-center rounded-full border border-charcoal/25 px-3 text-[12px] font-semibold hover:border-charcoal"
                        >
                          Buy it again
                        </Link>
                      )}
                    </div>
                    <p className="text-[14px] font-semibold">{formatPrice(item.lineTotal)}</p>
                  </li>
                );
              })}
            </ul>
          </section>

          {order.giftWrap && order.giftWrapDetail?.selection && (order.giftWrapDetail.items ?? []).length > 0 && (
            <section className="rounded-2xl border border-border bg-white px-5 py-4 md:px-7">
              <h2 className="mb-3 text-[15px] font-semibold">Gift wrap</h2>
              <ul className="space-y-2 text-[13px]">
                {(order.giftWrapDetail.items ?? []).map((g, i) => (
                  <li key={i}>
                    {g.quantity} × {g.title} ({sizeLabel(g.size)}) · {g.optionTitle}
                    {g.message ? <span className="block italic text-muted">“{g.message}”</span> : null}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {order.billingAddress && Object.keys(order.billingAddress).length > 0 && (
            <section className="rounded-2xl border border-border bg-white px-5 py-4 md:px-7">
              <p className={`${eyebrow} mb-2`}>Billing address</p>
              <AddressText address={{ ...order.shippingAddress, ...order.billingAddress }} />
            </section>
          )}
        </div>

        <aside className="space-y-5">
          <OrderActions order={order} />
          <div className="rounded-2xl bg-sand/60 p-5">
            <h2 className="mb-4 text-[16px] font-semibold">Order summary</h2>
            <dl className="space-y-2.5 text-[13px]">
              <div className="flex justify-between"><dt>Items ({itemCount})</dt><dd>{formatPrice(order.subtotal)}</dd></div>
              <div className="flex justify-between">
                <dt>Shipping</dt>
                <dd>{order.shippingAmount === 0 ? "Free" : formatPrice(order.shippingAmount)}</dd>
              </div>
              {order.giftWrap && (
                <div className="flex justify-between">
                  <dt>{order.giftWrapDetail?.title || "Gift wrap"}</dt>
                  <dd>{order.giftWrapAmount ? formatPrice(order.giftWrapAmount) : "Free"}</dd>
                </div>
              )}
              {(order.codFeeAmount ?? 0) > 0 && (
                <div className="flex justify-between">
                  <dt>{COD_FEE_LABEL}</dt>
                  <dd>{formatPrice(order.codFeeAmount ?? 0)}</dd>
                </div>
              )}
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
              {order.taxDetail && order.taxDetail.total > 0 && (
                <div className="flex justify-between text-[12px] text-muted">
                  <dt>Includes GST{order.taxDetail.intraState ? " (CGST + SGST)" : " (IGST)"}</dt>
                  <dd>{formatPrice(order.taxDetail.total)}</dd>
                </div>
              )}
              {order.paymentMethod === "cod" && (order.codAdvanceAmount ?? 0) > 0 && (
                <div className="flex justify-between text-[12.5px]">
                  <dt>Advance, paid online</dt>
                  <dd>{formatPrice(order.codAdvanceAmount ?? 0)}</dd>
                </div>
              )}
            </dl>
          </div>
          <div className="rounded-2xl border border-border bg-white p-5 text-[12.5px] leading-relaxed">
            <p className="mb-1 font-semibold">Need help with this order?</p>
            <p className="text-muted">
              Call <a href={`tel:${BRAND.phone.replace(/\s+/g, "")}`} className="whitespace-nowrap text-charcoal underline underline-offset-2">{BRAND.phone}</a> or email{" "}
              <a href={`mailto:${BRAND.email}`} className="text-charcoal underline underline-offset-2">{BRAND.email}</a> and mention {order.number}.
            </p>
          </div>
          <OrderCancelPanel order={order} onChange={setOrder} />
        </aside>
      </div>
    </div>
  );
}
