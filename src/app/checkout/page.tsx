"use client";

import { sizeLabel } from "@/lib/sizes";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Check, Gift, Minus, Plus, X } from "lucide-react";
import { AddressForm, AddressText } from "@/components/account/AddressForm";
import { SignInForm } from "@/components/account/SignInForm";
import { PageHeading, btnOutline, fieldInput, textAction } from "@/components/commerce/ui";
import { StoreImage } from "@/components/ui/StoreImage";
import { ApiError, api } from "@/lib/account-api";
import { payForOrder } from "@/lib/razorpay";
import { cn, formatPrice } from "@/lib/utils";
import { useAccountStore } from "@/store/account-store";
import { useInternationalStore } from "@/store/international-store";
import { useCartStore } from "@/store/cart-store";
import { useCartTotals } from "@/lib/use-international";
import type { Address, AddressInput, GiftWrapOption, OrderDetail, Quote } from "@/types/account";

interface ChosenAddress {
  address: AddressInput;
  save: boolean;
  isDefault: boolean;
}

type PaymentChoice = "prepaid" | "cod";

/** One gift box the customer packs: pieces per bag line (1-based line number) and a note. */
interface BoxDraft {
  qty: Record<number, number>;
  message: string;
}

const MAX_COUPONS = 2;
const GSTIN_RE = /^[0-9]{2}[A-Z0-9]{10}[0-9A-Z]Z[0-9A-Z]$/;

/** "₹50 per piece" style label for a gift wrap option. */
function giftOptionPrice(o: GiftWrapOption): string {
  if (o.price <= 0) return "Free";
  if (o.chargeMode === "per_item") return `${formatPrice(o.price)} per piece`;
  if (o.chargeMode === "per_box") {
    return `${formatPrice(o.price)} per box${o.boxCapacity ? ` · up to ${o.boxCapacity} pieces each` : ""}`;
  }
  return formatPrice(o.price);
}

/**
 * Checkout: 1) sign in with an email code, 2) choose or add a delivery address,
 * 3) review the server's prices (shipping by state, coupons, gift wrap), choose how to pay and
 * place the order. Online payment is collected by DOGRI after the order until a gateway is added.
 */
export default function CheckoutPage() {
  const router = useRouter();
  const items = useCartStore((s) => s.items);
  const hydrated = useCartStore((s) => s.hydrated);
  const clearCart = useCartStore((s) => s.clearCart);
  const status = useAccountStore((s) => s.status);
  const intlEnabled = useInternationalStore((s) => s.enabled);
  const intlCountries = useInternationalStore((s) => s.countries);
  // Countries offered in the address form (outside India), only when the store sells abroad.
  const deliveryCountries = intlEnabled ? intlCountries : undefined;
  const customer = useAccountStore((s) => s.customer);

  const [addresses, setAddresses] = useState<Address[] | null>(null);
  const [selectedId, setSelectedId] = useState<string | "new" | null>(null);
  const [chosen, setChosen] = useState<ChosenAddress | null>(null);
  // The quote (or error) for one set of inputs; a different key means a new quote is loading.
  const [quoted, setQuoted] = useState<{
    key: string;
    quote: Quote | null;
    error: string | null;
    code: string | null;
  }>({ key: "", quote: null, error: null, code: null });
  const [couponError, setCouponError] = useState<string | null>(null);
  const [couponInput, setCouponInput] = useState("");
  const [coupons, setCoupons] = useState<string[]>([]);
  const [payment, setPayment] = useState<PaymentChoice>("prepaid");
  const [giftWrap, setGiftWrap] = useState(false);
  const [giftOptionId, setGiftOptionId] = useState("");
  const [giftMessage, setGiftMessage] = useState("");
  const [planBoxes, setPlanBoxes] = useState(false);
  const [boxes, setBoxes] = useState<BoxDraft[]>([{ qty: {}, message: "" }]);
  // Gift wrap item by item: which bag lines (1-based), how many pieces, which wrap and a note each.
  const [wrapMode, setWrapMode] = useState<"all" | "pick">("all");
  const [picks, setPicks] = useState<Record<number, { qty: number; optionId: string; message: string }>>({});
  const [billingSame, setBillingSame] = useState(true);
  const [billing, setBilling] = useState<AddressInput | null>(null);
  const [gstin, setGstin] = useState("");
  const [placing, setPlacing] = useState(false);
  const [placeError, setPlaceError] = useState<string | null>(null);
  // One id per checkout visit: retrying "Place order" can never create two orders.
  const [requestId, setRequestId] = useState(() => crypto.randomUUID().replace(/-/g, ""));
  // Set when the payment window was closed or failed: the bag is kept and nothing was ordered.
  const [payNotice, setPayNotice] = useState<string | null>(null);

  const hasSoldOut = items.some((i) => i.availability === "Sold Out");
  const demoLines = items.filter((i) => i.set);
  const removeDemoLines = () => {
    const { removeItem } = useCartStore.getState();
    for (const line of demoLines) removeItem(line.id);
  };
  const localTotals = useCartTotals(items);
  const orderLines = items.filter((i) => !i.set);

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

  // The gift wrap the customer picked (first option until they choose).
  const lastQuote = quoted.quote;
  const giftOptions = lastQuote?.giftWrapOptions ?? [];
  const giftAvailable = Boolean(lastQuote?.giftWrapOption?.available) && giftOptions.length > 0;
  const giftOption = giftOptions.find((o) => o.id === giftOptionId) ?? giftOptions[0] ?? null;
  const pickActive = giftWrap && wrapMode === "pick";
  const boxPlanActive = giftWrap && !pickActive && planBoxes && giftOption?.chargeMode === "per_box";
  const plannedBoxes = boxes
    .map((b) => ({
      items: Object.entries(b.qty)
        .filter(([, q]) => q > 0)
        .map(([line, quantity]) => ({ line: Number(line), quantity })),
      message: b.message.trim(),
    }))
    .filter((b) => b.items.length > 0);
  // No box filled yet = let the store count the boxes from "pieces per box".
  const boxesPayload = boxPlanActive && plannedBoxes.length > 0 ? plannedBoxes : undefined;
  // Lines that left the bag drop out; pieces never exceed what the bag line holds now.
  const pickedItems = Object.entries(picks)
    .filter(([line]) => orderLines[Number(line) - 1])
    .map(([line, p]) => ({
      line: Number(line),
      quantity: Math.min(p.qty, orderLines[Number(line) - 1].quantity),
      optionId: p.optionId || undefined,
      message: p.message.trim(),
    }));

  /** What changes the price, so it is part of the quote key (notes are not). */
  const priced = {
    couponCodes: coupons,
    paymentMethod: payment,
    giftWrap: giftWrap && giftAvailable && (!pickActive || pickedItems.length > 0),
    giftWrapOptionId: giftWrap && giftOption ? giftOption.id : undefined,
    giftBoxes: boxesPayload?.map((b) => ({ items: b.items })),
    // Notes don't change the price, so they are left out of the quote key.
    giftItems: pickActive && pickedItems.length > 0
      ? pickedItems.map(({ line, quantity, optionId }) => ({ line, quantity, optionId }))
      : undefined,
  };

  // Server quote whenever the bag, the delivery state, coupons, payment or gift wrap change.
  const state = chosen?.address.state ?? "";
  const phone = chosen?.address.phone ?? "";
  const country = chosen?.address.country ?? "IN";
  const bagKey = orderLines.map((i) => `${i.id}x${i.quantity}`).join("|");
  const pricedKey = JSON.stringify(priced);
  const quoteKey = status === "signed-in" && state && bagKey ? `${country}|${state}|${phone}|${pricedKey}|${bagKey}` : "";
  useEffect(() => {
    if (!quoteKey) return;
    let cancelled = false;
    const body = { items: lineItems(), state, phone, country, ...JSON.parse(pricedKey) };
    api<Quote>("POST", "/api/account/quote", body)
      .then((q) => {
        if (!cancelled) setQuoted({ key: quoteKey, quote: q, error: null, code: null });
      })
      .catch((e) => {
        if (cancelled) return;
        if (e instanceof ApiError && e.code === "invalid_coupon") {
          setCouponError(e.message || "That coupon can't be used.");
          setCoupons((list) => list.slice(0, -1)); // re-quotes without the last coupon
          return;
        }
        if (e instanceof ApiError && e.code === "gift_wrap_unavailable") {
          setGiftWrap(false);
        }
        setQuoted((prev) => ({
          key: quoteKey,
          quote: prev.quote,
          error: e instanceof ApiError ? e.message : "Couldn't calculate your total.",
          code: e instanceof ApiError ? e.code : null,
        }));
      });
    return () => {
      cancelled = true;
    };
  }, [quoteKey, state, phone, country, pricedKey, lineItems]);
  const fresh = quoted.key === quoteKey;
  const quote = fresh && !quoted.error ? quoted.quote : null;
  const quoteError = fresh ? quoted.error : null;
  const quoteErrorCode = fresh ? quoted.code : null;
  const quoting = Boolean(quoteKey) && !fresh;
  const cod = quote?.cod ?? lastQuote?.cod ?? null;
  const codBlocked = payment === "cod" && cod !== null && !cod.codAvailable;

  const gstinClean = gstin.trim().toUpperCase();
  const gstinError = gstinClean && !GSTIN_RE.test(gstinClean) ? "Enter a valid 15 character GSTIN, or leave it blank." : null;
  const billingReady = billingSame || billing !== null;

  /** Server messages say "Item 2 …"; show the product's name (and size) instead. */
  const nameItems = (message: string) =>
    message.replace(/\bItem (\d+)\b/g, (whole, n: string) => {
      const line = orderLines[Number(n) - 1];
      return line ? `${line.title} (size ${sizeLabel(line.size)})` : whole;
    });

  const placeOrder = async () => {
    if (!chosen) return;
    setPlacing(true);
    setPlaceError(null);
    try {
      const order = await api<OrderDetail>("POST", "/api/account/orders", {
        requestId,
        items: lineItems(),
        shippingAddress: chosen.address,
        couponCodes: coupons.length ? coupons : undefined,
        paymentMethod: payment,
        giftWrap: priced.giftWrap,
        giftWrapOptionId: priced.giftWrapOptionId,
        giftMessage: priced.giftWrap && !pickActive && giftMessage.trim() ? giftMessage.trim() : undefined,
        giftBoxes: priced.giftWrap ? boxesPayload : undefined,
        giftItems: priced.giftWrap && pickActive
          ? pickedItems.map((p) => ({ ...p, message: p.message || undefined }))
          : undefined,
        billingSameAsShipping: billingSame,
        billingAddress: billingSame ? undefined : billing,
        gstin: gstinClean || undefined,
        saveAddress: chosen.save,
        addressDefault: chosen.save ? chosen.isDefault : undefined,
      });
      if (order.awaitingPayment) {
        // Nothing is ordered until the payment goes through: the bag stays as it is meanwhile.
        let result: Awaited<ReturnType<typeof payForOrder>>;
        try {
          result = await payForOrder(order.number);
        } catch (e) {
          result = { status: "failed", message: e instanceof ApiError ? e.message : "Couldn't open the payment window." };
        }
        if (result.status !== "paid") {
          // Give the held stock back at once; a payment still in flight is matched by the server.
          await api("POST", `/api/account/orders/${encodeURIComponent(order.number)}/pay/cancel`, {}).catch(() => undefined);
          setRequestId(crypto.randomUUID().replace(/-/g, ""));
          setPayNotice(
            result.status === "dismissed"
              ? "Payment wasn't completed, so no order was placed. Your bag is just as you left it."
              : `${result.message} No order was placed. Your bag is just as you left it.`
          );
          setPlacing(false);
          return;
        }
        clearCart();
        router.push(`/account/orders/${result.order.number}?placed=1`);
        return;
      }
      clearCart();
      router.push(`/account/orders/${order.number}?placed=1`);
    } catch (e) {
      setPlaceError(e instanceof ApiError ? nameItems(e.message) : "Couldn't place your order. Please try again.");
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
  const autoCoupons = (quote?.coupons ?? []).filter((c) => c.auto);
  const codeCoupons = (quote?.coupons ?? []).filter((c) => !c.auto);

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
                        countries={deliveryCountries}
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
                      <button type="button" onClick={() => setSelectedId("new")} className={textAction}>
                        + Add a new address
                      </button>
                    </>
                  )}

                  {/* Billing address */}
                  {addressDone && (
                    <div className="space-y-3 border-t border-border pt-4">
                      <label className="flex cursor-pointer items-center gap-2.5 text-[13px]">
                        <input
                          type="checkbox"
                          checked={billingSame}
                          onChange={(e) => setBillingSame(e.target.checked)}
                          className="accent-terracotta"
                        />
                        Billing address is the same as delivery
                      </label>
                      {!billingSame &&
                        (billing ? (
                          <div className="flex items-start justify-between gap-3 border border-border bg-white/50 p-4">
                            <div>
                              <p className="mb-1 text-[10px] uppercase tracking-[0.2em] text-muted">Billing address</p>
                              <AddressText address={billing} />
                            </div>
                            <button type="button" className={textAction} onClick={() => setBilling(null)}>
                              Change
                            </button>
                          </div>
                        ) : (
                          <div className="border border-border bg-white/50 p-4">
                            <p className="mb-4 text-[11px] uppercase tracking-[0.2em]">Billing address</p>
                            <AddressForm
                              submitLabel="Use for billing"
                              countries={deliveryCountries}
                              onSubmit={(address) => setBilling(address)}
                            />
                          </div>
                        ))}
                      <div>
                        <label htmlFor="checkout-gstin" className="mb-1.5 block text-[10px] uppercase tracking-[0.2em] text-muted">
                          GSTIN (optional, for a business invoice)
                        </label>
                        <input
                          id="checkout-gstin"
                          value={gstin}
                          maxLength={15}
                          onChange={(e) => setGstin(e.target.value.toUpperCase().replace(/[^0-9A-Z]/g, ""))}
                          placeholder="e.g. 08ABCDE1234F1Z5"
                          className={`${fieldInput} w-full font-mono`}
                          aria-invalid={gstinError ? true : undefined}
                        />
                        {gstinError && (
                          <p className="mt-1.5 text-[12.5px] text-terracotta" role="alert">
                            {gstinError}
                          </p>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              ))}
          </Step>

          {/* 3. Review & payment */}
          <Step number={3} title="Review & place order" disabled={!addressDone}>
            {addressDone && (
              <div className="space-y-6">
                {/* Payment */}
                <div>
                  <p className="mb-2 text-[10px] uppercase tracking-[0.2em] text-muted">Payment</p>
                  <div className="space-y-2">
                    <PaymentRadio
                      checked={payment === "prepaid"}
                      onChange={() => setPayment("prepaid")}
                      title="Pay online"
                      text="UPI, cards, net banking or wallets."
                    />
                    <PaymentRadio
                      checked={payment === "cod"}
                      onChange={() => setPayment("cod")}
                      title="Cash on delivery"
                      disabled={cod !== null && !cod.codAvailable}
                      text={
                        cod && !cod.codAvailable
                          ? cod.message
                          : cod && cod.advanceAmount > 0
                            ? `Pay ${formatPrice(cod.advanceAmount)} online before we ship (${cod.advancePercent}% advance), and ${formatPrice(cod.payOnDelivery)} in cash on delivery.`
                            : "Pay in cash when your order arrives."
                      }
                    />
                  </div>
                </div>

                {/* Gift wrap */}
                {giftAvailable && (
                  <div>
                    <p className="mb-2 text-[10px] uppercase tracking-[0.2em] text-muted">Gift wrap</p>
                    <label className="flex cursor-pointer items-start gap-2.5 text-[13px]">
                      <input
                        type="checkbox"
                        checked={giftWrap}
                        onChange={(e) => setGiftWrap(e.target.checked)}
                        className="mt-0.5 accent-terracotta"
                      />
                      <span>
                        <span className="inline-flex items-center gap-1.5 font-semibold">
                          <Gift className="h-4 w-4 text-terracotta" strokeWidth={1.6} aria-hidden />
                          {lastQuote?.giftWrapOption?.title || "Gift wrap"}
                        </span>
                        {lastQuote?.giftWrapOption?.description && (
                          <span className="block text-[12.5px] text-muted">{lastQuote.giftWrapOption.description}</span>
                        )}
                      </span>
                    </label>
                    {giftWrap && (
                      <div className="mt-3 space-y-3 border border-border bg-white/50 p-4">
                        {giftOptions.length > 1 &&
                          giftOptions.map((o) => (
                            <label key={o.id} className="flex cursor-pointer items-start gap-2.5 text-[13px]">
                              <input
                                type="radio"
                                name="gift-option"
                                checked={giftOption?.id === o.id}
                                onChange={() => setGiftOptionId(o.id)}
                                className="mt-0.5 accent-terracotta"
                              />
                              <span>
                                <span className="font-semibold">{o.title}</span> · {giftOptionPrice(o)}
                                {o.description && <span className="block text-[12.5px] text-muted">{o.description}</span>}
                              </span>
                            </label>
                          ))}
                        {giftOptions.length === 1 && giftOption && (
                          <p className="text-[13px]">
                            <span className="font-semibold">{giftOption.title}</span> · {giftOptionPrice(giftOption)}
                          </p>
                        )}

                        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="What to wrap">
                          {(
                            [
                              ["all", "Wrap every item"],
                              ["pick", "Choose items to wrap"],
                            ] as const
                          ).map(([mode, label]) => (
                            <button
                              key={mode}
                              type="button"
                              role="radio"
                              aria-checked={wrapMode === mode}
                              onClick={() => setWrapMode(mode)}
                              className={`rounded-full border px-4 py-1.5 text-[12.5px] font-semibold transition ${
                                wrapMode === mode
                                  ? "border-terracotta bg-terracotta text-white"
                                  : "border-border bg-white hover:border-charcoal"
                              }`}
                            >
                              {label}
                            </button>
                          ))}
                        </div>
                        {pickActive && (
                          <ul className="divide-y divide-border rounded-lg border border-border bg-white">
                            {orderLines.map((item, i) => {
                              const line = i + 1;
                              const allowed = quote?.items[i]?.giftWrapAllowed !== false;
                              const pick = picks[line];
                              return (
                                <li key={item.id} className={`p-3 text-[13px] ${allowed ? "" : "opacity-50"}`}>
                                  <label className="flex cursor-pointer items-start gap-2.5">
                                    <input
                                      type="checkbox"
                                      className="mt-0.5 accent-terracotta"
                                      disabled={!allowed}
                                      checked={Boolean(pick)}
                                      onChange={(e) =>
                                        setPicks((prev) => {
                                          const next = { ...prev };
                                          if (e.target.checked) next[line] = { qty: item.quantity, optionId: "", message: "" };
                                          else delete next[line];
                                          return next;
                                        })
                                      }
                                    />
                                    <span className="flex-1">
                                      <span className="font-medium">{item.title}</span>
                                      <span className="block text-[12px] text-muted">
                                        Size {sizeLabel(item.size)} · Qty {item.quantity}
                                        {!allowed ? " · can't be gift wrapped" : ""}
                                      </span>
                                    </span>
                                  </label>
                                  {pick && (
                                    <div className="mt-2 grid gap-2 pl-6 sm:grid-cols-2">
                                      {item.quantity > 1 && (
                                        <label className="text-[12px] text-muted">
                                          Pieces to wrap
                                          <select
                                            className={`${fieldInput} mt-1 h-11 py-0 leading-normal`}
                                            value={pick.qty}
                                            onChange={(e) =>
                                              setPicks((prev) => ({ ...prev, [line]: { ...pick, qty: Number(e.target.value) } }))
                                            }
                                          >
                                            {Array.from({ length: item.quantity }, (_, n) => n + 1).map((n) => (
                                              <option key={n} value={n}>
                                                {n}
                                              </option>
                                            ))}
                                          </select>
                                        </label>
                                      )}
                                      {giftOptions.length > 1 && (
                                        <label className="text-[12px] text-muted">
                                          Wrap
                                          <select
                                            className={`${fieldInput} mt-1 h-11 py-0 leading-normal`}
                                            value={pick.optionId || giftOption?.id || ""}
                                            onChange={(e) =>
                                              setPicks((prev) => ({ ...prev, [line]: { ...pick, optionId: e.target.value } }))
                                            }
                                          >
                                            {giftOptions.map((o) => (
                                              <option key={o.id} value={o.id}>
                                                {o.title} · {giftOptionPrice(o)}
                                              </option>
                                            ))}
                                          </select>
                                        </label>
                                      )}
                                      {lastQuote?.giftWrapOption?.allowMessage && (
                                        <label className="text-[12px] text-muted sm:col-span-2">
                                          Note for this gift (optional)
                                          <input
                                            className={`${fieldInput} mt-1 h-11 py-0 leading-normal`}
                                            maxLength={250}
                                            value={pick.message}
                                            onChange={(e) =>
                                              setPicks((prev) => ({ ...prev, [line]: { ...pick, message: e.target.value } }))
                                            }
                                          />
                                        </label>
                                      )}
                                    </div>
                                  )}
                                </li>
                              );
                            })}
                          </ul>
                        )}
                        {pickActive && pickedItems.length === 0 && (
                          <p className="text-[12px] text-terracotta">Tick the items you want gift wrapped.</p>
                        )}

                        {giftOption?.chargeMode === "per_box" && !pickActive && (
                          <div className="space-y-3">
                            <label className="flex cursor-pointer items-center gap-2.5 text-[13px]">
                              <input
                                type="checkbox"
                                checked={planBoxes}
                                onChange={(e) => setPlanBoxes(e.target.checked)}
                                className="accent-terracotta"
                              />
                              Choose which items go in each box
                            </label>
                            {planBoxes && (
                              <BoxPlanner
                                lines={orderLines.map((l, i) => ({
                                  line: i + 1,
                                  title: l.title,
                                  size: l.size,
                                  quantity: l.quantity,
                                  allowed: quote?.items[i]?.giftWrapAllowed !== false,
                                }))}
                                boxes={boxes}
                                capacity={giftOption.boxCapacity}
                                allowMessage={Boolean(lastQuote?.giftWrapOption?.allowMessage)}
                                onChange={setBoxes}
                              />
                            )}
                          </div>
                        )}

                        {lastQuote?.giftWrapOption?.allowMessage && !boxPlanActive && !pickActive && (
                          <div>
                            <label htmlFor="gift-note" className="mb-1.5 block text-[10px] uppercase tracking-[0.2em] text-muted">
                              Gift note (optional)
                            </label>
                            <textarea
                              id="gift-note"
                              value={giftMessage}
                              maxLength={250}
                              rows={3}
                              onChange={(e) => setGiftMessage(e.target.value)}
                              className={`${fieldInput} w-full resize-none py-2`}
                            />
                          </div>
                        )}
                        {(quote?.giftWrapDetail?.notWrappedPieces ?? 0) > 0 && (
                          <p className="text-[12px] text-muted">
                            {quote?.giftWrapDetail?.notWrappedPieces} piece(s) can&apos;t be gift wrapped and will be packed
                            normally.
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* Coupons */}
                <div>
                  <p className="mb-2 text-[10px] uppercase tracking-[0.2em] text-muted">Coupons</p>
                  {coupons.length < MAX_COUPONS && (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const code = couponInput.trim().toUpperCase();
                        if (!code || coupons.includes(code)) return;
                        setCouponError(null);
                        setCoupons((list) => [...list, code]);
                        setCouponInput("");
                      }}
                      className="flex gap-2"
                    >
                      <input
                        value={couponInput}
                        onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                        placeholder={coupons.length ? "Add another coupon" : "Coupon code"}
                        aria-label="Coupon code"
                        className={`${fieldInput} min-w-0 flex-1`}
                      />
                      <button type="submit" className={`${btnOutline} h-[46px] px-6`} disabled={!couponInput.trim() || quoting}>
                        Apply
                      </button>
                    </form>
                  )}
                  {couponError && (
                    <p className="mt-2 text-[13px] text-terracotta" role="alert">
                      {couponError}
                    </p>
                  )}
                  {(codeCoupons.length > 0 || autoCoupons.length > 0) && (
                    <ul className="mt-2 space-y-1.5 text-[13px]">
                      {codeCoupons.map((c) => (
                        <li key={c.code} className="flex items-center justify-between gap-3 text-success">
                          <span>
                            {c.code} applied · −{formatPrice(c.discountAmount)}
                          </span>
                          <button
                            type="button"
                            className="inline-flex items-center gap-1 underline underline-offset-4"
                            onClick={() => setCoupons((list) => list.filter((x) => x !== c.code))}
                          >
                            <X className="h-3.5 w-3.5" aria-hidden /> Remove
                          </button>
                        </li>
                      ))}
                      {autoCoupons.map((c) => (
                        <li key={c.code} className="text-success">
                          {c.description || c.code} · applied automatically · −{formatPrice(c.discountAmount)}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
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
                    Size {sizeLabel(item.size)} × {item.quantity}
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
            {quote?.giftWrap && (
              <div className="flex justify-between">
                <dt>
                  Gift wrap
                  {quote.giftWrapDetail?.chargeMode === "per_item" && ` (${quote.giftWrapDetail.units} pcs)`}
                  {quote.giftWrapDetail?.chargeMode === "per_box" &&
                    ` (${quote.giftWrapDetail.units} box${quote.giftWrapDetail.units === 1 ? "" : "es"})`}
                </dt>
                <dd>{quote.giftWrapAmount ? formatPrice(quote.giftWrapAmount) : "Free"}</dd>
              </div>
            )}
            {quote && quote.discountAmount > 0 && (
              <div className="flex justify-between text-terracotta">
                <dt>Discount{quote.couponCode ? ` (${quote.couponCode})` : ""}</dt>
                <dd>-{formatPrice(quote.discountAmount)}</dd>
              </div>
            )}
            <div className="flex justify-between border-t border-border pt-3 text-[15px] font-semibold">
              <dt>Total</dt>
              <dd>{formatPrice(quote?.total ?? localTotals.subtotal)}</dd>
            </div>
            <p className="text-right text-[11.5px] text-muted">Inclusive of all taxes</p>
            {quote && payment === "cod" && cod?.codAvailable && cod.advanceAmount > 0 && (
              <>
                <div className="flex justify-between text-[12.5px]">
                  <dt>Advance, paid online</dt>
                  <dd>{formatPrice(cod.advanceAmount)}</dd>
                </div>
                <div className="flex justify-between text-[12.5px]">
                  <dt>Cash on delivery</dt>
                  <dd>{formatPrice(cod.payOnDelivery)}</dd>
                </div>
              </>
            )}
          </dl>
          {quote && quote.subtotal !== localTotals.subtotal && (
            <p className="mt-3 text-[11.5px] text-muted">Prices were updated to the latest from the store.</p>
          )}
          {quoteError && (
            <p className="mt-3 text-[13px] text-terracotta" role="alert">
              {nameItems(quoteError)}{" "}
              {quoteErrorCode === "invalid_items" || quoteErrorCode === "out_of_stock" || quoteErrorCode === "not_shippable" ? (
                <Link href="/cart" className="font-bold underline underline-offset-4">
                  Update your bag
                </Link>
              ) : null}
            </p>
          )}
          {codBlocked && (
            <p className="mt-3 text-[13px] text-terracotta" role="alert">
              {cod?.message}
            </p>
          )}
          {placeError && (
            <p className="mt-3 text-[13px] text-terracotta" role="alert">
              {placeError}
            </p>
          )}
          {payNotice && !placing && (
            <p className="mt-3 rounded-lg border border-terracotta/30 bg-terracotta/5 px-3 py-2.5 text-[13px] text-ink" role="alert">
              {payNotice}
            </p>
          )}

          <button
            type="button"
            className="mt-6 inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#ab3335] px-6 text-[15px] font-semibold normal-case tracking-normal text-white shadow-[0_2px_6px_rgba(171,51,53,0.35)] transition hover:bg-[#962a2c] hover:shadow-[0_4px_12px_rgba(171,51,53,0.4)] active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ab3335] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-[#d9b5b6] disabled:shadow-none"
            disabled={
              !addressDone ||
              !quote ||
              quoting ||
              placing ||
              hasSoldOut ||
              demoLines.length > 0 ||
              codBlocked ||
              !billingReady ||
              Boolean(gstinError)
            }
            onClick={() => void placeOrder()}
          >
            <svg aria-hidden viewBox="0 0 20 20" className="h-4 w-4" fill="currentColor">
              <path fillRule="evenodd" d="M10 2a4 4 0 0 0-4 4v2H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1V9a1 1 0 0 0-1-1h-1V6a4 4 0 0 0-4-4Zm2 6V6a2 2 0 1 0-4 0v2h4Z" clipRule="evenodd" />
            </svg>
            {placing ? "Placing your order…" : "Place order"}
          </button>
          {!billingReady && (
            <p className="mt-2 text-[12px] text-terracotta">Add the billing address, or tick “same as delivery”.</p>
          )}
          {demoLines.length > 0 && (
            <div className="mt-3 text-[12px] leading-relaxed text-terracotta" role="alert">
              <p>
                {demoLines.map((l) => `${l.title} (${l.set?.label})`).join(", ")}{" "}
                {demoLines.length === 1 ? "isn’t" : "aren’t"} available to order online yet. Please remove{" "}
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

function PaymentRadio({
  checked,
  onChange,
  title,
  text,
  disabled = false,
}: {
  checked: boolean;
  onChange: () => void;
  title: string;
  text: string;
  disabled?: boolean;
}) {
  return (
    <label
      className={cn(
        "flex cursor-pointer gap-3 border p-4 transition-colors",
        checked ? "border-terracotta bg-sand/50" : "border-border bg-white/50 hover:border-charcoal/40",
        disabled && "cursor-not-allowed opacity-60"
      )}
    >
      <input
        type="radio"
        name="payment"
        checked={checked}
        disabled={disabled}
        onChange={onChange}
        className="mt-1 accent-terracotta"
      />
      <span className="text-[13px] leading-relaxed">
        <span className="block font-semibold">{title}</span>
        <span className="block text-muted">{text}</span>
      </span>
    </label>
  );
}

/** Lets the customer split bag lines into gift boxes, each with its own note. */
function BoxPlanner({
  lines,
  boxes,
  capacity,
  allowMessage,
  onChange,
}: {
  lines: { line: number; title: string; size: string; quantity: number; allowed: boolean }[];
  boxes: BoxDraft[];
  capacity: number | null;
  allowMessage: boolean;
  onChange: (next: BoxDraft[]) => void;
}) {
  const used = (line: number) => boxes.reduce((n, b) => n + (b.qty[line] ?? 0), 0);
  const setQty = (boxIndex: number, line: number, value: number) =>
    onChange(boxes.map((b, i) => (i === boxIndex ? { ...b, qty: { ...b.qty, [line]: value } } : b)));

  return (
    <div className="space-y-3">
      {boxes.map((box, boxIndex) => {
        const pieces = Object.values(box.qty).reduce((n, q) => n + q, 0);
        const over = capacity !== null && pieces > capacity;
        return (
          <div key={boxIndex} className="border border-border bg-white p-3">
            <div className="mb-2 flex items-center justify-between">
              <p className="text-[12px] font-semibold uppercase tracking-[0.14em]">
                Box {boxIndex + 1} · {pieces} pc{pieces === 1 ? "" : "s"}
                {capacity ? ` of ${capacity}` : ""}
              </p>
              {boxes.length > 1 && (
                <button
                  type="button"
                  className="text-[12px] underline underline-offset-4"
                  onClick={() => onChange(boxes.filter((_, i) => i !== boxIndex))}
                >
                  Remove box
                </button>
              )}
            </div>
            <ul className="space-y-2">
              {lines
                .filter((l) => l.allowed)
                .map((l) => {
                  const inBox = box.qty[l.line] ?? 0;
                  const left = l.quantity - used(l.line);
                  return (
                    <li key={l.line} className="flex items-center justify-between gap-3 text-[12.5px]">
                      <span className="min-w-0 truncate">
                        {l.title} · {l.size}
                      </span>
                      <span className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          aria-label={`One less ${l.title} in box ${boxIndex + 1}`}
                          disabled={inBox <= 0}
                          onClick={() => setQty(boxIndex, l.line, inBox - 1)}
                          className="inline-flex h-7 w-7 items-center justify-center border border-border disabled:opacity-40"
                        >
                          <Minus className="h-3.5 w-3.5" aria-hidden />
                        </button>
                        <span className="w-5 text-center tabular-nums">{inBox}</span>
                        <button
                          type="button"
                          aria-label={`One more ${l.title} in box ${boxIndex + 1}`}
                          disabled={left <= 0}
                          onClick={() => setQty(boxIndex, l.line, inBox + 1)}
                          className="inline-flex h-7 w-7 items-center justify-center border border-border disabled:opacity-40"
                        >
                          <Plus className="h-3.5 w-3.5" aria-hidden />
                        </button>
                      </span>
                    </li>
                  );
                })}
            </ul>
            {over && <p className="mt-2 text-[12px] text-terracotta">One box takes up to {capacity} pieces.</p>}
            {allowMessage && (
              <input
                value={box.message}
                maxLength={250}
                onChange={(e) => onChange(boxes.map((b, i) => (i === boxIndex ? { ...b, message: e.target.value } : b)))}
                placeholder="Note for this box (optional)"
                aria-label={`Note for box ${boxIndex + 1}`}
                className={`${fieldInput} mt-2 w-full`}
              />
            )}
          </div>
        );
      })}
      {boxes.length < 30 && (
        <button type="button" className={textAction} onClick={() => onChange([...boxes, { qty: {}, message: "" }])}>
          + Add another box
        </button>
      )}
    </div>
  );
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
