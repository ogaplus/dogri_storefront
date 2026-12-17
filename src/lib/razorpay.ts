"use client";

import { ApiError, api } from "@/lib/account-api";
import type { OrderDetail } from "@/types/account";

/** What store-account returns to open the Razorpay window for an order. */
interface PayStart {
  keyId: string;
  razorpayOrderId: string;
  amount: number;
  currency: string;
  orderNumber: string;
  notes?: Record<string, string>;
  prefill: { name: string; email: string; contact: string };
}

interface RazorpaySuccess {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

type RazorpayCtor = new (options: Record<string, unknown>) => {
  open: () => void;
  on: (event: string, cb: (response: unknown) => void) => void;
};

declare global {
  interface Window {
    Razorpay?: RazorpayCtor;
  }
}

let loading: Promise<void> | null = null;

/** Loads Razorpay's checkout script once. */
function loadCheckout(): Promise<void> {
  if (typeof window !== "undefined" && window.Razorpay) return Promise.resolve();
  if (loading) return loading;
  loading = new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      loading = null;
      reject(new ApiError(0, "network", "Couldn't open the payment window. Check your connection and try again."));
    };
    document.body.appendChild(script);
  });
  return loading;
}

export type PayResult =
  | { status: "paid"; order: OrderDetail }
  | { status: "dismissed" }
  | { status: "failed"; message: string };

/**
 * Pays the amount due on one of the customer's orders: asks the server for a Razorpay order,
 * opens the Razorpay window, then has the server verify and record the payment.
 */
export async function payForOrder(orderNumber: string): Promise<PayResult> {
  const start = await api<PayStart>("POST", `/api/account/orders/${encodeURIComponent(orderNumber)}/pay`, {});
  await loadCheckout();
  const Razorpay = window.Razorpay;
  if (!Razorpay) return { status: "failed", message: "Couldn't open the payment window. Please try again." };

  return new Promise<PayResult>((resolve) => {
    let settled = false;
    const finish = (result: PayResult) => {
      if (!settled) {
        settled = true;
        resolve(result);
      }
    };
    const checkout = new Razorpay({
      key: start.keyId,
      order_id: start.razorpayOrderId,
      amount: start.amount,
      currency: start.currency,
      name: "DOGRI",
      description: `Order ${start.orderNumber}`,
      // Square brand icon; outside the site's password gate, so Razorpay can load it on staging too.
      image: `${window.location.origin}/icon.png`,
      prefill: start.prefill,
      notes: start.notes ?? { order_number: start.orderNumber, source: "DOGRI website" },
      theme: { color: "#ab3335" },
      // Only UPI, cards and netbanking: no EMI (card or cardless), Pay Later or wallets.
      config: {
        display: {
          hide: [{ method: "emi" }, { method: "cardless_emi" }, { method: "paylater" }, { method: "wallet" }],
          preferences: { show_default_blocks: true },
        },
      },
      handler: (response: RazorpaySuccess) => {
        api<OrderDetail>("POST", `/api/account/orders/${encodeURIComponent(orderNumber)}/pay/verify`, response)
          .then((order) => finish({ status: "paid", order }))
          .catch((e) =>
            finish({
              status: "failed",
              message: e instanceof ApiError ? e.message : "We couldn't confirm the payment yet. It will update shortly.",
            })
          );
      },
      modal: { ondismiss: () => finish({ status: "dismissed" }) },
    });
    checkout.on("payment.failed", () => {
      // Razorpay keeps the window open so the customer can try another method; nothing to do here.
    });
    checkout.open();
  });
}
