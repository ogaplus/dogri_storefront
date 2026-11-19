"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Check } from "lucide-react";
import { AddressForm, AddressText } from "@/components/account/AddressForm";
import { SignInForm } from "@/components/account/SignInForm";
import { PageHeading, btnOutline, btnPrimary, fieldInput, textAction } from "@/components/commerce/ui";
import { StoreImage } from "@/components/ui/StoreImage";
import { ApiError, api } from "@/lib/account-api";
import { cn, formatPrice } from "@/lib/utils";
import { useAccountStore } from "@/store/account-store";
import { calculateCartTotals, useCartStore } from "@/store/cart-store";
import type { Address, AddressInput, OrderDetail, Quote } from "@/types/account";

interface ChosenAddress {
  address: AddressInput;
  save: boolean;
  isDefault: boolean;
}

/**
 * Checkout: 1) sign in with an email code, 2) choose or add a delivery address,
 * 3) review the server's prices (shipping by state, coupon) and place the order.
 * Payment is collected by DOGRI after the order (online payment comes later).
 */
export default function CheckoutPage() {
  const router = useRouter();
  const items = useCartStore((s) => s.items);
  const hydrated = useCartStore((s) => s.hydrated);
  const clearCart = useCartStore((s) => s.clearCart);
  const status = useAccountStore((s) => s.status);
  const customer = useAccountStore((s) => s.customer);

  const [addresses, setAddresses] = useState<Address[] | null>(null);
  const [selectedId, setSelectedId] = useState<string | "new" | null>(null);
  const [chosen, setChosen] = useState<ChosenAddress | null>(null);
  // The quote (or error) for one set of inputs; a different key means a new quote is loading.
  const [quoted, setQuoted] = useState<{ key: string; quote: Quote | null; error: string | null }>({
    key: "",
    quote: null,
    error: null,
  });
  const [couponError, setCouponError] = useState<string | null>(null);
  const [couponInput, setCouponInput] = useState("");
  const [coupon, setCoupon] = useState("");
  const [placing, setPlacing] = useState(false);
  const [placeError, setPlaceError] = useState<string | null>(null);
  // One id per checkout visit: retrying "Place order" can never create two orders.
  const [requestId] = useState(() => crypto.randomUUID().replace(/-/g, ""));

  const hasSoldOut = items.some((i) => i.availability === "Sold Out");
  const demoLines = items.filter((i) => i.set);
  const removeDemoLines = () => {
    const { removeItem } = useCartStore.getState();
    for (const line of demoLines) removeItem(line.id);
  };
  const localTotals = calculateCartTotals(items);

  useEffect(() => {
    if (hydrated && items.length === 0 && !placing) router.replace("/cart");
  }, [hydrated, items.length, placing, router]);

  // Saved addresses once signed in; pick the default one.
  useEffect(() => {
    if (status !== "signed-in") return;
    api<Address[]>("GET", "/api/account/addresses")
      .then((list) => {
        setAddresses(list);
        const preferred = list.find((a) => a.isDefault) ?? list[0];
        if (preferred) {
          setSelectedId(preferred.id);
          setChosen({ address: stripAddress(preferred), save: false, isDefault: false });
        } else {
          setSelectedId("new");
        }
      })
      .catch(() => {
        setAddresses([]);
        setSelectedId("new");
      });
  }, [status]);

  const lineItems = useCallback(
    () =>
      // Demo set-combination lines (see CartItem.set) are never quoted or ordered.
      useCartStore.getState().items.filter((i) => !i.set).map((i) => ({
        handle: i.handle,
        size: i.size,
        quantity: i.quantity,
        imageUrl: i.image?.url.startsWith("https://") ? i.image.url : "",
      })),
    []
  );

  // Server quote whenever the bag, the delivery state or the coupon changes.
  const state = chosen?.address.state ?? "";
  const bagKey = items.filter((i) => !i.set).map((i) => `${i.id}x${i.quantity}`).join("|");
  const quoteKey = status === "signed-in" && state && bagKey ? `${state}|${coupon}|${bagKey}` : "";
  useEffect(() => {
    if (!quoteKey) return;
    let cancelled = false;
    api<Quote>("POST", "/api/account/quote", { items: lineItems(), state, couponCode: coupon })
      .then((q) => {
        if (!cancelled) setQuoted({ key: quoteKey, quote: q, error: null });
      })
      .catch((e) => {
        if (cancelled) return;
        if (e instanceof ApiError && e.code === "invalid_coupon") {
          setCouponError(e.message || "That coupon can't be used.");
          setCoupon(""); // re-quotes without the coupon
          return;
        }
        setQuoted({
          key: quoteKey,
          quote: null,
          error: e instanceof ApiError ? e.message : "Couldn't calculate your total.",
        });
      });
    return () => {
      cancelled = true;
    };
  }, [quoteKey, state, coupon, lineItems]);
  const quote = quoted.key === quoteKey ? quoted.quote : null;
  const quoteError = quoted.key === quoteKey ? quoted.error : null;
  const quoting = Boolean(quoteKey) && quoted.key !== quoteKey;

  const placeOrder = async () => {
    if (!chosen) return;
    setPlacing(true);
    setPlaceError(null);
    try {
      const order = await api<OrderDetail>("POST", "/api/account/orders", {
        requestId,
        items: lineItems(),
        shippingAddress: chosen.address,
        couponCode: coupon || undefined,
        saveAddress: chosen.save,
        addressDefault: chosen.save ? chosen.isDefault : undefined,
      });
      clearCart();
      router.push(`/account/orders/${order.number}?placed=1`);
    } catch (e) {
      setPlaceError(e instanceof ApiError ? e.message : "Couldn't place your order. Please try again.");
      setPlacing(false);
    }
  };

  if (!hydrated || items.length === 0) {
    return (
      <div className="container-premium py-16 text-center text-[13px] text-muted" role="status">
        {placing ? "Order placed! Taking you to your order…" : "Preparing checkout…"}
      </div>
    );
  }

  const signedIn = status === "signed-in";
  const addressDone = signedIn && chosen !== null && selectedId !== "new";

  return (
    <div className="container-premium py-8 md:py-12">
      <PageHeading title="Checkout" />

      <div className="grid grid-cols-1 gap-10 lg:grid-cols-[1fr_380px] lg:gap-14">
        <div className="space-y-5">
          {/* 1. Account */}
          <Step number={1} title="Account" done={signedIn}>
            {status === "loading" ? (
              <p className="text-[13px] text-muted">Checking your account…</p>
            ) : signedIn ? (
              <p className="text-[13px]">
                Signed in as <span className="font-bold">{customer?.email}</span>
              </p>
            ) : (
              <SignInForm
                title="Sign in to check out"
                subtitle="Enter your email and we'll send you a 6-digit code. Your order and addresses are saved to your account."
              />
            )}
          </Step>

          {/* 2. Address */}
          <Step number={2} title="Delivery address" done={addressDone} disabled={!signedIn}>
            {signedIn &&
              (addresses === null ? (
                <p className="text-[13px] text-muted">Loading your addresses…</p>
              ) : (
                <div className="space-y-3">
                  {addresses.map((a) => (
                    <label
                      key={a.id}
                      className={cn(
                        "flex cursor-pointer gap-3 border p-4 transition-colors",
                        selectedId === a.id ? "border-terracotta bg-sand/50" : "border-border bg-white/50 hover:border-charcoal/40"
                      )}
                    >
                      <input
                        type="radio"
                        name="address"
                        checked={selectedId === a.id}
                        onChange={() => {
                          setSelectedId(a.id);
                          setChosen({ address: stripAddress(a), save: false, isDefault: false });
                        }}
                        className="mt-1 accent-terracotta"
                      />
                      <AddressText address={a} />
                    </label>
                  ))}
                  {selectedId === "new" ? (
                    <div className="border border-border bg-white/50 p-4">
                      <p className="mb-4 text-[11px] uppercase tracking-[0.2em]">New address</p>
                      <AddressForm
                        submitLabel="Deliver here"
                        showSave
                        onSubmit={(address, { save, isDefault }) => {
                          setChosen({ address, save, isDefault: isDefault || (addresses.length === 0 && save) });
                          setSelectedId(`new:${Date.now()}`);
                        }}
                        onCancel={addresses.length ? () => setSelectedId(addresses[0].id) : undefined}
                      />
                    </div>
                  ) : (
                    <>
                      {selectedId?.startsWith("new:") && chosen && (
                        <div className="flex gap-3 border border-terracotta bg-sand/50 p-4">
                          <Check className="mt-1 h-4 w-4 text-terracotta" aria-hidden />
                          <AddressText address={chosen.address} />
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() => setSelectedId("new")}
                        className={textAction}
                      >
                        + Add a new address
                      </button>
                    </>
                  )}
                </div>
              ))}
          </Step>

          {/* 3. Review & payment */}
          <Step number={3} title="Review & place order" disabled={!addressDone}>
            {addressDone && (
              <div className="space-y-5">
                <div>
                  <p className="mb-2 text-[10px] uppercase tracking-[0.2em] text-muted">Payment</p>
                  <p className="border border-border bg-white/50 p-4 text-[13px] leading-relaxed">
                    Online payment is coming soon. After you place the order, our team will contact you
                    to confirm it and share payment options.
                  </p>
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    setCouponError(null);
                    setCoupon(couponInput.trim().toUpperCase());
                  }}
                  className="flex gap-2"
                >
                  <input
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                    placeholder="Coupon code"
                    aria-label="Coupon code"
                    className={`${fieldInput} min-w-0 flex-1`}
                  />
                  <button type="submit" className={`${btnOutline} h-[46px] px-6`} disabled={!couponInput.trim() || quoting}>
                    Apply
                  </button>
                </form>
                {couponError && (
                  <p className="text-[13px] text-terracotta" role="alert">
                    {couponError}
                  </p>
                )}
                {quote?.couponCode && (
                  <p className="text-[13px] text-success">
                    Coupon {quote.couponCode} applied.{" "}
                    <button
                      type="button"
                      className="underline underline-offset-4"
                      onClick={() => {
                        setCoupon("");
                        setCouponInput("");
                      }}
                    >
                      Remove
                    </button>
                  </p>
                )}
              </div>
            )}
          </Step>
        </div>

        {/* Summary */}
        <aside className="h-fit bg-sand/60 p-5 md:p-6 lg:sticky lg:top-28">
          <h2 className="mb-5 font-serif text-[20px] tracking-[0.05em]">Order Summary</h2>
          <ul className="mb-5 max-h-72 space-y-4 overflow-y-auto">
            {items.map((item) => (
              <li key={item.id} className="flex gap-3">
                <div className="relative aspect-[4/5] w-16 shrink-0 img-skeleton overflow-hidden bg-sand">
                  {item.image && (
                    <StoreImage src={item.image.url} alt={item.image.alt || item.title} fill className="img-fashion" sizes="64px" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 text-[11px] uppercase leading-snug tracking-[0.12em]">{item.title}</p>
                  <p className="mt-1 text-[12px] text-muted">
                    Size {item.size} × {item.quantity}
                    {item.set && <span className="block">{item.set.label}</span>}
                  </p>
                  {item.availability === "Sold Out" && <p className="text-[12px] text-terracotta">Sold out</p>}
                </div>
                <p className="text-[13px] font-semibold">{formatPrice(item.price * item.quantity)}</p>
              </li>
            ))}
          </ul>

          <dl className="space-y-2.5 border-t border-border pt-4 text-[13px]">
            <div className="flex justify-between">
              <dt>Subtotal</dt>
              <dd>{formatPrice(quote?.subtotal ?? localTotals.subtotal)}</dd>
            </div>
            <div className="flex justify-between">
              <dt>Shipping</dt>
              <dd>
                {quote
                  ? quote.shippingAmount === 0
                    ? "Free"
                    : formatPrice(quote.shippingAmount)
                  : state
                    ? "Calculating…"
                    : "Add an address"}
              </dd>
            </div>
            {quote && quote.discountAmount > 0 && (
              <div className="flex justify-between text-terracotta">
                <dt>Discount</dt>
                <dd>-{formatPrice(quote.discountAmount)}</dd>
              </div>
            )}
            <div className="flex justify-between border-t border-border pt-3 text-[15px] font-semibold">
              <dt>Total</dt>
              <dd>{formatPrice(quote?.total ?? localTotals.subtotal)}</dd>
            </div>
          </dl>
          {quote && quote.subtotal !== localTotals.subtotal && (
            <p className="mt-3 text-[11.5px] text-muted">Prices were updated to the latest from the store.</p>
          )}
          {quoteError && (
            <p className="mt-3 text-[13px] text-terracotta" role="alert">
              {quoteError}{" "}
              <Link href="/cart" className="font-bold underline underline-offset-4">
                Update your bag
              </Link>
            </p>
          )}
          {placeError && (
            <p className="mt-3 text-[13px] text-terracotta" role="alert">
              {placeError}
            </p>
          )}

          <button
            type="button"
            className={`${btnPrimary} mt-6 h-12 w-full`}
            disabled={!addressDone || !quote || quoting || placing || hasSoldOut || demoLines.length > 0}
            onClick={() => void placeOrder()}
          >
            {placing ? "Placing order…" : quote ? `Place order · ${formatPrice(quote.total)}` : "Place order"}
          </button>
          {demoLines.length > 0 && (
            <div className="mt-3 text-[12px] leading-relaxed text-terracotta" role="alert">
              <p>
                {demoLines.map((l) => `${l.title} (${l.set?.label})`).join(", ")}{" "}
                {demoLines.length === 1 ? "isn\u2019t" : "aren\u2019t"} available to order online yet. Please remove{" "}
                {demoLines.length === 1 ? "it" : "them"} to continue, or choose the complete suit.
              </p>
              <button type="button" onClick={removeDemoLines} className="mt-1.5 underline underline-offset-4">
                Remove and continue
              </button>
            </div>
          )}
          {hasSoldOut && (
            <p className="mt-2 text-[12px] text-terracotta">Remove sold-out items from your bag first.</p>
          )}
          <p className="mt-3 text-center text-[11px] leading-relaxed text-muted">
            By placing your order, you agree to our{" "}
            <Link href="/pages/terms-and-conditions" className="underline underline-offset-4 hover:text-terracotta">
              Terms &amp; Conditions
            </Link>{" "}
            and{" "}
            <Link href="/pages/privacy-policy" className="underline underline-offset-4 hover:text-terracotta">
              Privacy Policy
            </Link>
            .
          </p>
          <Link href="/cart" className={`${textAction} mt-4 block text-center`}>
            Return to bag
          </Link>
        </aside>
      </div>
    </div>
  );
}

function stripAddress(a: Address): AddressInput {
  return { name: a.name, phone: a.phone, line1: a.line1, line2: a.line2, city: a.city, state: a.state, pincode: a.pincode };
}

function Step({
  number,
  title,
  done = false,
  disabled = false,
  children,
}: {
  number: number;
  title: string;
  done?: boolean;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section className={cn("border border-border bg-white/40 p-5 md:p-6", disabled && "opacity-50")}>
      <h2 className="mb-4 flex items-center gap-3 font-serif text-[19px] tracking-[0.04em]">
        <span
          className={cn(
            "inline-flex h-6 w-6 items-center justify-center font-sans text-[11px] text-white",
            done ? "bg-success" : "bg-terracotta"
          )}
        >
          {done ? <Check className="h-3.5 w-3.5" /> : number}
        </span>
        {title}
      </h2>
      {!disabled && children}
    </section>
  );
}
