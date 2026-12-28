"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Gift, Lock, Minus, Plus, RotateCcw, ShoppingBag, Tag, Trash2, Truck, X } from "lucide-react";
import { validateAddress } from "@/components/account/AddressForm";
import { CheckoutContact, type CheckoutContactHandle } from "@/components/checkout/CheckoutContact";
import { AddressFields, CheckRow, Dot, EMPTY_ADDRESS, FieldError, FloatInput } from "@/components/checkout/fields";
import { gstinAddressError, isValidGstin } from "@/lib/gstin-state";
import { PaymentIcons } from "@/components/ui/PaymentIcons";
import { StoreImage } from "@/components/ui/StoreImage";
import { ApiError, api } from "@/lib/account-api";
import { BRAND, COD_FEE_LABEL } from "@/lib/constants";
import { firstInvalidField, revealFieldError } from "@/lib/field-error";
import { fetchCourierDelivery, type CourierDelivery } from "@/lib/delivery";
import { giftLinePrice, giftOptionPrice, giftWrapEstimate, useGiftWrap } from "@/lib/gift-wrap";
import { payForOrder } from "@/lib/razorpay";
import { trackBeginCheckout, trackPurchase } from "@/lib/tracking";
import { offerHint, offerLine } from "@/lib/coupon-offers";
import { sizeLabel } from "@/lib/sizes";
import { useCartTotals } from "@/lib/use-international";
import { cn, formatPrice } from "@/lib/utils";
import { useAccountStore } from "@/store/account-store";
import { MAX_QUANTITY, useCartStore } from "@/store/cart-store";
import { useInternationalStore } from "@/store/international-store";
import { useCouponDraftStore } from "@/store/coupon-draft-store";
import type { CartItem } from "@/types";
import type { Address, AddressInput, CodCheck, CouponOffer, GiftWrapOption, OrderDetail, Quote } from "@/types/account";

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
const sectionTitle = "text-[19px] font-semibold tracking-[-0.01em]";
const subTitle = "mb-3 text-[15px] font-semibold";
/** Bordered group of selectable rows (addresses, shipping, payment, billing). */
const group = "overflow-hidden rounded-lg border border-[#dedede] bg-white";
const groupPanel = "border-t border-[#dedede] bg-[#f5f5f5] px-4 py-4";

/** A value that only settles after the shopper stops typing (so the quote isn't asked per key). */
function useDebounced<T>(value: T, ms: number): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return settled;
}

function stripAddress(a: Address): AddressInput {
  return { name: a.name, phone: a.phone, line1: a.line1, line2: a.line2, city: a.city, state: a.state, pincode: a.pincode };
}

function cleanAddress(a: AddressInput): AddressInput {
  const clean: AddressInput = {
    name: a.name.trim(),
    phone: a.phone.trim(),
    line1: a.line1.trim(),
    line2: a.line2.trim(),
    city: a.city.trim(),
    state: a.state.trim(),
    pincode: a.pincode.trim(),
  };
  if (a.country && a.country !== "IN") clean.country = a.country;
  return clean;
}

const isBlank = (a: AddressInput) => !a.name && !a.phone && !a.line1 && !a.line2 && !a.city && !a.pincode;
const oneLine = (a: AddressInput) =>
  [a.line1, a.line2, a.city, [a.state, a.pincode].filter(Boolean).join(" ")].filter(Boolean).join(", ");

/**
 * Checkout, one page: Contact (email code) · Delivery · Shipping method · Gift wrap ·
 * Payment · Billing, with the order summary on the right (a collapsible bar on phones).
 */
export default function CheckoutPage() {
  const router = useRouter();
  const items = useCartStore((s) => s.items);
  const hydrated = useCartStore((s) => s.hydrated);
  const [placing, setPlacing] = useState(false);

  useEffect(() => {
    if (hydrated && items.length === 0 && !placing) router.replace("/cart");
  }, [hydrated, items.length, placing, router]);

  if (!hydrated || items.length === 0) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center bg-white text-[13px] text-muted" role="status">
        {placing ? "Order placed! Taking you to your order…" : "Preparing checkout…"}
      </div>
    );
  }
  return <Checkout placing={placing} setPlacing={setPlacing} />;
}

function Checkout({ placing, setPlacing }: { placing: boolean; setPlacing: (v: boolean) => void }) {
  const router = useRouter();
  const items = useCartStore((s) => s.items);
  const clearCart = useCartStore((s) => s.clearCart);
  const status = useAccountStore((s) => s.status);
  const customer = useAccountStore((s) => s.customer);
  const intlEnabled = useInternationalStore((s) => s.enabled);
  const intlCountries = useInternationalStore((s) => s.countries);
  // Countries offered in the address form (outside India), only when the store sells abroad.
  const deliveryCountries = intlEnabled ? intlCountries : undefined;
  const signedIn = status === "signed-in";

  const contactRef = useRef<CheckoutContactHandle>(null);
  const formRef = useRef<HTMLDivElement>(null);

  // Delivery: a saved address (its id) or the inline new-address fields ("new").
  const [addresses, setAddresses] = useState<Address[] | null>(null);
  const [selectedId, setSelectedId] = useState<string>("new");
  const [draft, setDraft] = useState<AddressInput>(EMPTY_ADDRESS);
  const [saveDraft, setSaveDraft] = useState(true);
  // Field errors show once the shopper presses Pay with something missing.
  const [attempted, setAttempted] = useState(false);

  // The quote (or error) for one set of inputs; a different key means a new quote is loading.
  const [quoted, setQuoted] = useState<{
    key: string;
    quote: Quote | null;
    error: string | null;
    code: string | null;
  }>({ key: "", quote: null, error: null, code: null });
  const [couponError, setCouponError] = useState<string | null>(null);
  const [coupons, setCoupons] = useState<string[]>(() =>
    useCouponDraftStore.getState().codes.slice(0, MAX_COUPONS)
  );
  const setBagCoupons = useCouponDraftStore((s) => s.setCodes);
  const clearBagCoupons = useCouponDraftStore((s) => s.clear);
  useEffect(() => {
    setBagCoupons(coupons);
  }, [coupons, setBagCoupons]);
  const [payment, setPayment] = useState<PaymentChoice>("prepaid");

  // Gift wrap lives on the bag lines (CartItem.giftWrap), so the bag, the summary here and the
  // gift wrap section always agree. Only the extras (pieces, wrap, note per line) live here.
  const setLineGiftWrap = useCartStore((s) => s.setLineGiftWrap);
  const setAllGiftWrap = useCartStore((s) => s.setAllGiftWrap);
  const [giftOptionId, setGiftOptionId] = useState("");
  const [giftMessage, setGiftMessage] = useState("");
  const [planBoxes, setPlanBoxes] = useState(false);
  const [boxes, setBoxes] = useState<BoxDraft[]>([{ qty: {}, message: "" }]);
  // Gift wrap item by item: per bag line id, how many pieces, which wrap and a note.
  const [wrapPref, setWrapPref] = useState<"all" | "pick">("all");
  const [pickExtras, setPickExtras] = useState<Record<string, { qty: number; optionId: string; message: string }>>({});

  const [billingSame, setBillingSame] = useState(true);
  const [billingDraft, setBillingDraft] = useState<AddressInput>(EMPTY_ADDRESS);
  const [gstInvoice, setGstInvoice] = useState(false);
  const [gstin, setGstin] = useState("");
  const [placeError, setPlaceError] = useState<string | null>(null);
  const [summaryOpen, setSummaryOpen] = useState(false);
  // One id per checkout visit: retrying "Pay now" can never create two orders.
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
  const checkoutTracked = useRef(false);
  useEffect(() => {
    if (checkoutTracked.current) return;
    checkoutTracked.current = true;
    trackBeginCheckout(items.filter((item) => !item.set && item.availability !== "Sold Out"));
  }, [items]);
  const wrappedLines = orderLines.filter((i) => i.giftWrap);
  const giftWrap = wrappedLines.length > 0;
  const setGiftWrap = (on: boolean) => setAllGiftWrap(on);
  // Every line ticked = "Wrap every item" (unless the shopper chose to pick); otherwise pick.
  const wrapMode: "all" | "pick" = giftWrap && wrappedLines.length === orderLines.length ? wrapPref : "pick";
  const setWrapMode = (mode: "all" | "pick") => {
    setWrapPref(mode);
    if (mode === "all") setAllGiftWrap(true);
  };
  /** Take a line out of the bag right here (e.g. one that is no longer available). */
  const removeLine = (id: string) => {
    useCartStore.getState().removeItem(id);
    setBoxes([{ qty: {}, message: "" }]); // box plans use line numbers, which just shifted
  };

  const setLineQuantity = (id: string, quantity: number) => {
    useCartStore.getState().updateQuantity(id, quantity);
    setBoxes([{ qty: {}, message: "" }]);
  };

  // Saved addresses once signed in: pick the default, unless the shopper already started typing one.
  const draftRef = useRef(draft);
  useEffect(() => {
    draftRef.current = draft;
  }, [draft]);
  useEffect(() => {
    if (status !== "signed-in") return;
    let alive = true;
    api<Address[]>("GET", "/api/account/addresses")
      .then((list) => {
        if (!alive) return;
        setAddresses(list);
        const preferred = list.find((a) => a.isDefault) ?? list[0];
        if (preferred && isBlank(draftRef.current)) setSelectedId(preferred.id);
        if (!preferred && !draftRef.current.name && customer?.name) {
          setDraft((d) => ({ ...d, name: customer.name }));
        }
      })
      .catch(() => alive && setAddresses([]));
    return () => {
      alive = false;
    };
    // customer.name only seeds an empty name once the list loads.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  const savedList = signedIn ? (addresses ?? []) : [];
  const savedChosen = savedList.find((a) => a.id === selectedId) ?? null;
  const usingNew = !savedChosen;
  const draftErrors = validateAddress(draft);
  const draftValid = Object.keys(draftErrors).length === 0;
  const draftAbroad = Boolean(draft.country && draft.country !== "IN");
  const chosen: ChosenAddress | null = savedChosen
    ? { address: stripAddress(savedChosen), save: false, isDefault: false }
    : draftValid
      ? {
          address: cleanAddress(draft),
          save: signedIn && saveDraft && !draftAbroad,
          isDefault: savedList.length === 0 && saveDraft && !draftAbroad,
        }
      : null;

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
  // Before the first quote (or when it fails) the store's published gift wrap settings stand in.
  const giftInfo = useGiftWrap();
  const giftOptions = lastQuote?.giftWrapOptions?.length ? lastQuote.giftWrapOptions : (giftInfo?.options ?? []);
  const giftMeta = lastQuote?.giftWrapOption ?? giftInfo;
  const giftAvailable = Boolean(giftMeta?.available) && giftOptions.length > 0;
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
  // The ticked lines; pieces never exceed what the bag line holds now.
  const pickOf = (item: CartItem) => {
    const x = pickExtras[item.id];
    return { qty: Math.min(x?.qty ?? item.quantity, item.quantity), optionId: x?.optionId ?? "", message: x?.message ?? "" };
  };
  const setPick = (item: CartItem, patch: Partial<{ qty: number; optionId: string; message: string }>) =>
    setPickExtras((prev) => ({ ...prev, [item.id]: { ...pickOf(item), ...patch } }));
  const pickedItems = orderLines
    .map((item, i) => ({ item, line: i + 1 }))
    .filter(({ item }) => item.giftWrap)
    .map(({ item, line }) => {
      const p = pickOf(item);
      return { line, quantity: p.qty, optionId: p.optionId || undefined, message: p.message.trim() };
    });

  /** What changes the price, so it is part of the quote key (notes are not). */
  const priced = {
    couponCodes: coupons,
    paymentMethod: payment,
    giftWrap: giftWrap && giftAvailable && (!pickActive || pickedItems.length > 0),
    giftWrapOptionId: giftWrap && giftOption ? giftOption.id : undefined,
    giftBoxes: boxesPayload?.map((b) => ({ items: b.items })),
    giftItems: pickActive && pickedItems.length > 0
      ? pickedItems.map(({ line, quantity, optionId }) => ({ line, quantity, optionId }))
      : undefined,
  };

  // Server quote whenever the bag, the delivery state, coupons, payment or gift wrap change.
  // Typing an address only re-quotes once the shopper pauses.
  const whereKey = useDebounced(
    chosen ? JSON.stringify([chosen.address.state, chosen.address.phone, chosen.address.country ?? "IN"]) : "",
    savedChosen ? 0 : 450
  );
  const where = whereKey ? (JSON.parse(whereKey) as [string, string, string]) : null;
  const state = where?.[0] ?? "";
  const phone = where?.[1] ?? "";
  const country = where?.[2] ?? "IN";
  const bagKey = orderLines.map((i) => `${i.id}x${i.quantity}`).join("|");
  const pricedKey = JSON.stringify(priced);
  const quoteKey =
    signedIn && where && (state || country !== "IN") && bagKey ? `${country}|${state}|${phone}|${pricedKey}|${bagKey}` : "";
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
          setCouponError(e.message || "That code can't be used.");
          setCoupons((list) => list.slice(0, -1)); // re-quotes without the last code
          return;
        }
        if (e instanceof ApiError && e.code === "gift_wrap_unavailable") {
          useCartStore.getState().setAllGiftWrap(false);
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
  const deliveryPin =
    chosen && (!chosen.address.country || chosen.address.country === "IN") ? chosen.address.pincode.trim() : "";
  const [courierCheck, setCourierCheck] = useState<CourierDelivery | null>(null);
  useEffect(() => {
    let live = true;
    if (!/^[1-9]\d{5}$/.test(deliveryPin)) return;
    void fetchCourierDelivery(deliveryPin).then((info) => {
      if (live) setCourierCheck(info);
    });
    return () => {
      live = false;
    };
  }, [deliveryPin]);
  const courier = courierCheck && courierCheck.pincode === deliveryPin ? courierCheck : null;
  const courierNoCod = Boolean(courier && (!courier.serviceable || !courier.cod));
  const courierBlocked = Boolean(courier && courier.serviceable === false && courier.blockOrders);
  const codQuoted = quote?.cod ?? lastQuote?.cod ?? null;
  const cod: CodCheck | null =
    courierNoCod && (!codQuoted || codQuoted.codAvailable)
      ? {
          reason: "pincode",
          advanceAmount: 0,
          payOnDelivery: 0,
          advancePercent: 0,
          ...codQuoted,
          codAvailable: false,
          message: `Cash on delivery isn't available for PIN code ${deliveryPin}. Please pay online.`,
        }
      : codQuoted;
  const codBlocked = payment === "cod" && cod !== null && !cod.codAvailable;

  const gstinClean = gstin.trim().toUpperCase();
  // Format first, then the GSTIN must belong to the billing address's state and PIN code.
  const gstinError = !gstInvoice
    ? null
    : !gstinClean
      ? "Enter your GSTIN to get a GST invoice."
      : !isValidGstin(gstinClean)
      ? "Enter a valid 15 character GSTIN."
      : gstinAddressError(gstinClean, billingSame ? (chosen?.address ?? draft) : billingDraft);
  const billingErrors = billingSame ? {} : validateAddress(billingDraft);
  const billingValid = Object.keys(billingErrors).length === 0;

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
    setPayNotice(null);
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
        billingAddress: billingSame ? undefined : cleanAddress(billingDraft),
        gstin: gstInvoice ? gstinClean || undefined : undefined,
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
        trackPurchase(result.order, orderLines);
        clearCart();
        clearBagCoupons();
        router.push(`/account/orders/${result.order.number}?placed=1`);
        return;
      }
      trackPurchase(order, orderLines);
      clearCart();
      clearBagCoupons();
      router.push(`/account/orders/${order.number}?placed=1`);
    } catch (e) {
      setPlaceError(e instanceof ApiError ? nameItems(e.message) : "Couldn't place your order. Please try again.");
      setPlacing(false);
    }
  };

  /** Pay now: point at whatever is still missing, otherwise place the order. */
  const submit = () => {
    setAttempted(true);
    if (!signedIn) {
      contactRef.current?.focus("Enter your email to continue — we'll send a 6-digit code.");
      return;
    }
    const needsFix = !chosen || !billingValid || Boolean(gstinError);
    if (needsFix) {
      requestAnimationFrame(() => revealFieldError(firstInvalidField(formRef.current)));
      return;
    }
    if (!quote || quoting || hasSoldOut || demoLines.length > 0 || codBlocked || courierBlocked) return;
    void placeOrder();
  };

  const gstDeliveryDate = gstDeliveryDateLabel();
  const autoCoupons = (quote?.coupons ?? []).filter((c) => c.auto);
  const codeCoupons = (quote?.coupons ?? []).filter((c) => !c.auto);
  // Gift wrap cost: the server's figure once quoted, else an estimate from the chosen wrap.
  const giftEstimate =
    giftWrap && giftAvailable
      ? giftWrapEstimate(
          giftOption,
          orderLines.map((l) => (l.giftWrap ? { ...l, quantity: pickActive ? pickOf(l).qty : l.quantity } : l))
        )
      : null;
  const giftCost: GiftCost | null = quote?.giftWrap
    ? {
        amount: quote.giftWrapAmount ?? 0,
        pieces: quote.giftWrapDetail?.wrappedPieces ?? giftEstimate?.pieces ?? 0,
        units: quote.giftWrapDetail?.units ?? giftEstimate?.units ?? 0,
        unitPrice: quote.giftWrapDetail?.unitPrice ?? giftOption?.price ?? 0,
        chargeMode: quote.giftWrapDetail?.chargeMode ?? giftOption?.chargeMode ?? "per_item",
        estimate: false,
      }
    : giftEstimate && giftOption
      ? { ...giftEstimate, unitPrice: giftOption.price, chargeMode: giftOption.chargeMode, estimate: true }
      : null;
  const total = quote?.total ?? localTotals.subtotal + (giftCost?.amount ?? 0);
  // Lines the server says can't be ordered ("Item 2 … no longer available"), to mark in the summary.
  const unavailableIds =
    quoteError && (quoteErrorCode === "invalid_items" || quoteErrorCode === "out_of_stock" || quoteErrorCode === "not_shippable")
      ? [...quoteError.matchAll(/\bItem (\d+)\b/g)].map((m) => orderLines[Number(m[1]) - 1]?.id).filter((id): id is string => Boolean(id))
      : [];
  const noWrapIds = quote ? orderLines.filter((_, i) => quote.items[i]?.giftWrapAllowed === false).map((l) => l.id) : [];
  const payLabel = placing
    ? payment === "cod" && !(cod && cod.advanceAmount > 0)
      ? "Placing your order…"
      : "Processing…"
    : payment === "cod"
      ? cod && cod.codAvailable && cod.advanceAmount > 0
        ? "Pay advance & place order"
        : "Place order"
      : "Pay now";

  const discount = (
    <DiscountBox
      offers={quote?.offers ?? []}
      coupons={coupons}
      codeCoupons={codeCoupons}
      autoCoupons={autoCoupons}
      error={couponError}
      busy={quoting}
      onApply={(code) => {
        setCouponError(null);
        if (!signedIn) {
          setCouponError("Sign in with your email first, then apply the code.");
          return;
        }
        if (!chosen) {
          setCouponError("Add your delivery address first, then apply the code.");
          return;
        }
        if (!coupons.includes(code)) setCoupons((list) => [...list, code]);
      }}
      onRemove={(code) => setCoupons((list) => list.filter((x) => x !== code))}
    />
  );

  const summary = (
    <Summary
      items={items}
      quote={quote}
      subtotal={quote?.subtotal ?? localTotals.subtotal}
      total={total}
      hasAddress={Boolean(chosen)}
      quoting={quoting}
      payment={payment}
      cod={cod}
      priceChanged={Boolean(quote && quote.subtotal !== localTotals.subtotal)}
      discount={discount}
      gift={giftAvailable ? giftOption : null}
      giftCost={giftCost}
      giftQtyOf={(item) => (pickActive ? pickOf(item).qty : item.quantity)}
      unavailableIds={unavailableIds}
      noWrapIds={noWrapIds}
      onToggleGift={setLineGiftWrap}
      onRemove={removeLine}
      onQuantity={setLineQuantity}
    />
  );

  return (
    <div className="bg-white text-charcoal [font-family:-apple-system,BlinkMacSystemFont,'Segoe_UI',Roboto,Helvetica,Arial,sans-serif]">
      {/* Distraction-free header: logo and the way back to the bag */}
      <header className="border-b border-[#dedede] bg-white lg:grid lg:grid-cols-[minmax(0,calc(50%_+_50px))_minmax(0,1fr)]">
        <div className="flex h-16 items-center px-4 sm:px-8 lg:justify-end lg:pr-12">
          <div className="flex w-full max-w-[540px] items-center justify-between">
            <Link href="/" aria-label={`${BRAND.name} home`} className="block">
              <Image
                src={BRAND.logo.src}
                alt={BRAND.name}
                width={BRAND.logo.width}
                height={BRAND.logo.height}
                priority
                unoptimized
                className="h-9 w-auto"
              />
            </Link>
            <BagLink className="lg:hidden" />
          </div>
        </div>
        <div className="hidden items-center pl-12 pr-8 lg:flex">
          <div className="flex w-full max-w-[440px] justify-end">
            <BagLink />
          </div>
        </div>
      </header>

      {/* Phones: the order summary folds into a bar under the header */}
      <div className="border-b border-[#dedede] bg-[#f5f5f5] lg:hidden">
        <button
          type="button"
          aria-expanded={summaryOpen}
          onClick={() => setSummaryOpen((o) => !o)}
          className="flex w-full items-center justify-between px-4 py-4 text-[14px] sm:px-8"
        >
          <span className="inline-flex items-center gap-1.5 text-terracotta">
            {summaryOpen ? "Hide order summary" : "Order summary"}
            <ChevronDown className={cn("h-4 w-4 transition-transform", summaryOpen && "rotate-180")} aria-hidden />
          </span>
          <span className="text-[17px] font-semibold">{formatPrice(total)}</span>
        </button>
        {summaryOpen && <div className="border-t border-[#dedede] px-4 pb-6 pt-5 sm:px-8">{summary}</div>}
      </div>

      <div className="lg:grid lg:min-h-[calc(100vh-64px)] lg:grid-cols-[minmax(0,calc(50%_+_50px))_minmax(0,1fr)]">
        <div className="flex px-4 pb-14 pt-7 sm:px-8 lg:justify-end lg:py-11 lg:pr-12">
          <div ref={formRef} className="w-full max-w-[540px] space-y-10">
            <CheckoutContact ref={contactRef} />

            {/* Delivery */}
            <section aria-labelledby="co-delivery">
              <h2 id="co-delivery" className={cn(sectionTitle, "mb-3")}>
                Delivery
              </h2>
              {signedIn && addresses === null ? (
                <div className="h-[160px] animate-pulse rounded-md bg-[#ededed]" aria-label="Loading your addresses" />
              ) : savedList.length > 0 ? (
                <div className={group} role="radiogroup" aria-label="Delivery address">
                  {savedList.map((a, i) => {
                    const on = selectedId === a.id;
                    return (
                      <label
                        key={a.id}
                        className={cn(
                          // Corners follow the rounded list (8px − 1px border) so the ring isn't clipped.
                          "relative flex cursor-pointer items-start gap-3 px-4 py-3.5 transition-colors first:rounded-t-[7px]",
                          i > 0 && "border-t border-[#dedede]",
                          on
                            ? "z-[1] bg-terracotta/[0.04] shadow-[inset_0_0_0_1.5px_var(--terracotta)]"
                            : "hover:bg-[#fafafa]"
                        )}
                      >
                        <input
                          type="radio"
                          name="co-address"
                          className="sr-only"
                          checked={on}
                          onChange={() => setSelectedId(a.id)}
                        />
                        <span className="mt-0.5">
                          <Dot on={on} />
                        </span>
                        <span className="min-w-0 flex-1 text-[13.5px] leading-snug">
                          <span className="flex items-center gap-2">
                            <span className="font-medium">{a.name}</span>
                            {a.isDefault && (
                              <span className="rounded-full bg-[#ededed] px-2 py-0.5 text-[10.5px] font-semibold text-[#545454]">
                                Default
                              </span>
                            )}
                          </span>
                          <span className="mt-0.5 block text-[13px] text-[#707070]">
                            {oneLine(a)} · {a.phone}
                          </span>
                        </span>
                      </label>
                    );
                  })}
                  <label
                    className={cn(
                      "relative flex cursor-pointer items-center gap-3 border-t border-[#dedede] px-4 py-3.5 text-[13.5px] font-medium last:rounded-b-[7px]",
                      usingNew
                        ? "z-[1] bg-terracotta/[0.04] shadow-[inset_0_0_0_1.5px_var(--terracotta)]"
                        : "hover:bg-[#fafafa]"
                    )}
                  >
                    <input
                      type="radio"
                      name="co-address"
                      className="sr-only"
                      checked={usingNew}
                      onChange={() => setSelectedId("new")}
                    />
                    <Dot on={usingNew} />
                    Use a new address
                  </label>
                  {usingNew && (
                    <div className={groupPanel}>
                      <AddressFields
                        value={draft}
                        onChange={setDraft}
                        errors={attempted ? draftErrors : {}}
                        countries={deliveryCountries}
                      />
                      {!draftAbroad && (
                        <CheckRow checked={saveDraft} onChange={setSaveDraft} className="mt-3.5">
                          Save this address for next time
                        </CheckRow>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <>
                  <AddressFields
                    value={draft}
                    onChange={setDraft}
                    errors={attempted ? draftErrors : {}}
                    countries={deliveryCountries}
                  />
                  {draftAbroad ? (
                    <p className="mt-3 text-[12.5px] text-[#707070]">
                      Addresses outside India are used for this order only and aren&apos;t saved.
                    </p>
                  ) : (
                    <CheckRow checked={saveDraft} onChange={setSaveDraft} className="mt-3.5">
                      Save this information for next time
                    </CheckRow>
                  )}
                </>
              )}
            </section>

            {/* Shipping method */}
            <section aria-labelledby="co-shipping">
              <h2 id="co-shipping" className={subTitle}>
                Shipping method
              </h2>
              {!chosen || !signedIn ? (
                <p className="rounded-lg bg-[#f5f5f5] px-4 py-4 text-center text-[13.5px] text-[#707070]">
                  {signedIn
                    ? "Enter your shipping address to view available shipping methods."
                    : "Confirm your email and enter your address to see shipping."}
                </p>
              ) : quote ? (
                <div className="flex items-center justify-between gap-3 rounded-lg border border-charcoal bg-[#f5f5f5] px-4 py-3.5">
                  <span className="flex items-center gap-3">
                    <Dot on />
                    <span>
                      <span className="block text-[14px] font-medium">
                        {country !== "IN" ? "International shipping" : "Standard shipping"}
                      </span>
                      <span className="block text-[12.5px] text-[#707070]">
                        Tracked delivery to {chosen.address.city || chosen.address.state}
                      </span>
                    </span>
                  </span>
                  <span className="text-[14px] font-semibold">
                    {quote.shippingAmount === 0 ? "FREE" : formatPrice(quote.shippingAmount)}
                  </span>
                </div>
              ) : quoteError ? (
                <p className="rounded-md border border-terracotta/30 bg-terracotta/5 px-4 py-3.5 text-[13.5px] text-terracotta" role="alert">
                  {nameItems(quoteError)}{" "}
                  {quoteErrorCode === "invalid_items" || quoteErrorCode === "out_of_stock" || quoteErrorCode === "not_shippable" ? (
                    <Link href="/cart" className="font-semibold underline underline-offset-4">
                      Update your bag
                    </Link>
                  ) : null}
                </p>
              ) : (
                <div className="flex items-center gap-3 rounded-md bg-[#f5f5f5] px-4 py-4 text-[13.5px] text-[#545454]">
                  <Truck className="h-4 w-4 animate-pulse" aria-hidden /> Finding shipping for your address…
                </div>
              )}
            </section>

            {/* Gift wrap */}
            {giftAvailable && (
              <section aria-labelledby="co-gift">
                <h2 id="co-gift" className={subTitle}>
                  Gift wrap
                </h2>
                <div className={group}>
                  <label className={cn("flex cursor-pointer items-start gap-3 px-4 py-3.5", giftWrap && "bg-terracotta/[0.04] shadow-[inset_0_0_0_1.5px_var(--terracotta)]")}>
                    <input type="checkbox" className="sr-only" checked={giftWrap} onChange={(e) => setGiftWrap(e.target.checked)} />
                    <span className="mt-0.5">
                      <Dot on={giftWrap} square />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5 text-[14px] font-medium">
                        <Gift className="h-4 w-4 text-terracotta" strokeWidth={1.7} aria-hidden />
                        {giftMeta?.title || "Gift wrap"}
                      </span>
                      {giftMeta?.description && (
                        <span className="mt-0.5 block text-[12.5px] text-[#707070]">{giftMeta.description}</span>
                      )}
                    </span>
                    <span className="shrink-0 text-right">
                      {giftWrap && giftCost ? (
                        <>
                          <span className="block text-[14px] font-semibold">
                            {giftCost.amount > 0 ? formatPrice(giftCost.amount) : "FREE"}
                          </span>
                          <span className="block text-[12px] text-[#707070]">{giftCostDetail(giftCost)}</span>
                        </>
                      ) : giftOption ? (
                        <span className="block text-[12.5px] font-semibold">{giftOptionPrice(giftOption)}</span>
                      ) : null}
                    </span>
                  </label>
                  {giftWrap && (
                    <div className={cn(groupPanel, "space-y-4")}>
                      {giftOptions.length > 1 ? (
                        <div className="overflow-hidden rounded-md border border-[#d9d9d9] bg-white" role="radiogroup" aria-label="Wrap style">
                          {giftOptions.map((o, i) => {
                            const on = giftOption?.id === o.id;
                            return (
                              <label
                                key={o.id}
                                className={cn(
                                  "flex cursor-pointer items-start gap-3 px-3.5 py-3 text-[13.5px]",
                                  i > 0 && "border-t border-[#dedede]",
                                  on && "bg-[#f5f5f5]"
                                )}
                              >
                                <input
                                  type="radio"
                                  name="gift-option"
                                  className="sr-only"
                                  checked={on}
                                  onChange={() => setGiftOptionId(o.id)}
                                />
                                <span className="mt-0.5">
                                  <Dot on={on} />
                                </span>
                                <span className="min-w-0 flex-1">
                                  <span className="font-medium">{o.title}</span>
                                  {o.description && <span className="block text-[12.5px] text-[#707070]">{o.description}</span>}
                                </span>
                                <span className="shrink-0 text-[12.5px] font-semibold">{giftOptionPrice(o)}</span>
                              </label>
                            );
                          })}
                        </div>
                      ) : (
                        giftOption && (
                          <p className="text-[13.5px]">
                            <span className="font-medium">{giftOption.title}</span> · {giftOptionPrice(giftOption)}
                          </p>
                        )
                      )}

                      <div className="grid grid-cols-2 gap-1 rounded-md bg-[#ededed] p-1" role="radiogroup" aria-label="What to wrap">
                        {(
                          [
                            ["all", "Wrap every item"],
                            ["pick", "Choose items"],
                          ] as const
                        ).map(([mode, label]) => (
                          <button
                            key={mode}
                            type="button"
                            role="radio"
                            aria-checked={wrapMode === mode}
                            onClick={() => setWrapMode(mode)}
                            className={cn(
                              "h-9 rounded-[5px] text-[13px] font-medium transition",
                              wrapMode === mode ? "bg-white shadow-sm" : "text-[#545454] hover:text-charcoal"
                            )}
                          >
                            {label}
                          </button>
                        ))}
                      </div>

                      {pickActive && (
                        <ul className="divide-y divide-[#dedede] overflow-hidden rounded-md border border-[#d9d9d9] bg-white">
                          {orderLines.map((item, i) => {
                            const allowed = quote?.items[i]?.giftWrapAllowed !== false;
                            const pick = item.giftWrap ? pickOf(item) : null;
                            return (
                              <li key={item.id} className={cn("p-3 text-[13px]", !allowed && "opacity-50")}>
                                <label className="flex cursor-pointer items-center gap-3">
                                  <input
                                    type="checkbox"
                                    className="sr-only"
                                    disabled={!allowed}
                                    checked={Boolean(pick)}
                                    onChange={(e) => setLineGiftWrap(item.id, e.target.checked)}
                                  />
                                  <Dot on={Boolean(pick)} square />
                                  <Thumb item={item} size="sm" />
                                  <span className="min-w-0 flex-1">
                                    <span className="block truncate font-medium">{item.title}</span>
                                    <span className="block text-[12px] text-[#707070]">
                                      Size {sizeLabel(item.size)} · Qty {item.quantity}
                                      {!allowed ? " · can't be gift wrapped" : ""}
                                    </span>
                                  </span>
                                </label>
                                {pick && (
                                  <div className="mt-2.5 grid gap-2 pl-[30px] sm:grid-cols-2">
                                    {item.quantity > 1 && (
                                      <label className="text-[12px] text-[#707070]">
                                        Pieces to wrap
                                        <select
                                          className="mt-1 h-10 w-full rounded-md border border-[#d9d9d9] bg-white px-2 text-[13px] text-charcoal"
                                          value={pick.qty}
                                          onChange={(e) =>
                                            setPick(item, { qty: Number(e.target.value) })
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
                                      <label className="text-[12px] text-[#707070]">
                                        Wrap
                                        <select
                                          className="mt-1 h-10 w-full rounded-md border border-[#d9d9d9] bg-white px-2 text-[13px] text-charcoal"
                                          value={pick.optionId || giftOption?.id || ""}
                                          onChange={(e) =>
                                            setPick(item, { optionId: e.target.value })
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
                                    {giftMeta?.allowMessage && (
                                      <input
                                        className="h-10 rounded-md border border-[#d9d9d9] bg-white px-3 text-[13px] sm:col-span-2"
                                        maxLength={250}
                                        placeholder="Note for this gift (optional)"
                                        aria-label={`Gift note for ${item.title}`}
                                        value={pick.message}
                                        onChange={(e) =>
                                          setPick(item, { message: e.target.value })
                                        }
                                      />
                                    )}
                                  </div>
                                )}
                              </li>
                            );
                          })}
                        </ul>
                      )}
                      {pickActive && pickedItems.length === 0 && (
                        <p className="text-[12.5px] text-terracotta">Tick the items you want gift wrapped.</p>
                      )}

                      {giftOption?.chargeMode === "per_box" && !pickActive && (
                        <div className="space-y-3">
                          <CheckRow checked={planBoxes} onChange={setPlanBoxes}>
                            Choose which items go in each box
                          </CheckRow>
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
                              allowMessage={Boolean(giftMeta?.allowMessage)}
                              onChange={setBoxes}
                            />
                          )}
                        </div>
                      )}

                      {giftMeta?.allowMessage && !boxPlanActive && !pickActive && (
                        <textarea
                          value={giftMessage}
                          maxLength={250}
                          rows={3}
                          placeholder="Gift note (optional)"
                          aria-label="Gift note"
                          onChange={(e) => setGiftMessage(e.target.value)}
                          className="w-full resize-none rounded-md border border-[#d9d9d9] bg-white px-3 py-2.5 text-[13.5px] outline-none focus:border-charcoal"
                        />
                      )}
                      {!pickActive && !quote?.giftWrapDetail?.selection && (quote?.giftWrapDetail?.notWrappedPieces ?? 0) > 0 && (
                        <p className="text-[12.5px] text-[#707070]">
                          {quote?.giftWrapDetail?.notWrappedPieces} piece(s) can&apos;t be gift wrapped and will be packed
                          normally.
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </section>
            )}

            {/* Payment */}
            <section aria-labelledby="co-payment">
              <h2 id="co-payment" className={sectionTitle}>
                Payment
              </h2>
              <p className="mb-3 mt-0.5 text-[13.5px] text-[#707070]">All transactions are secure and encrypted.</p>
              <div className={group} role="radiogroup" aria-label="Payment method">
                <PayRow
                  on={payment === "prepaid"}
                  onSelect={() => setPayment("prepaid")}
                  title="Pay online"
                  subtitle="UPI, cards, net banking & wallets"
                  right={<PaymentIcons className="gap-1 [&>li]:h-6 [&>li]:w-9 [&>li]:rounded-[4px] [&>li]:shadow-none" />}
                >
                  <div className="flex flex-col items-center gap-2 py-2 text-center">
                    <svg viewBox="0 0 52 36" className="h-9 w-[52px] text-[#8a8a8a]" aria-hidden>
                      <rect x="1" y="1" width="40" height="28" rx="3" fill="none" stroke="currentColor" strokeWidth="1.6" />
                      <path d="M1 8h40" stroke="currentColor" strokeWidth="1.6" />
                      <path d="M34 22h16m0 0-5-5m5 5-5 5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    <p className="max-w-[340px] text-[13px] leading-relaxed text-[#545454]">
                      After you click “Pay now”, a secure Razorpay window opens to complete your payment. Your order is
                      placed as soon as the payment goes through.
                    </p>
                  </div>
                </PayRow>
                <PayRow
                  on={payment === "cod"}
                  onSelect={() => setPayment("cod")}
                  title={cod && cod.codAvailable && cod.advanceAmount > 0 ? `Advance ${cod.advancePercent}%, balance cash on delivery` : "Cash on delivery"}
                  subtitle={courierNoCod ? `Not available for PIN code ${deliveryPin}` : cod && !cod.codAvailable ? "Not available for this order" : undefined}
                  disabled={cod !== null && !cod.codAvailable}
                  border
                >
                  <p className="py-1 text-center text-[13px] leading-relaxed text-[#545454]">
                    {cod && cod.advanceAmount > 0
                      ? `Pay ${formatPrice(cod.advanceAmount)} online now (${cod.advancePercent}% advance) and ${formatPrice(cod.payOnDelivery)} in cash when your order arrives.`
                      : "Pay in cash when your order arrives."}
                    {cod && (cod.codFee ?? 0) > 0 && (
                      <span className="mt-1 block text-[12.5px]">
                        A {COD_FEE_LABEL.toLowerCase()} of {formatPrice(cod.codFee ?? 0)} is added to the order.
                      </span>
                    )}
                  </p>
                </PayRow>
              </div>
              {cod && !cod.codAvailable && payment === "cod" && (
                <p className="mt-2 text-[13px] text-terracotta" role="alert">
                  {cod.message}
                </p>
              )}
              {cod && !cod.codAvailable && payment !== "cod" && cod.message && !courierNoCod && (
                <p className="mt-2 text-[12.5px] text-[#707070]">Cash on delivery: {cod.message}</p>
              )}
            </section>

            {/* Billing */}
            <section aria-labelledby="co-billing">
              <h2 id="co-billing" className={subTitle}>
                Billing address
              </h2>
              <div className={group} role="radiogroup" aria-label="Billing address">
                {(
                  [
                    [true, "Same as shipping address"],
                    [false, "Use a different billing address"],
                  ] as const
                ).map(([same, label], i) => (
                  <label
                    key={label}
                    className={cn(
                      "flex cursor-pointer items-center gap-3 px-4 py-3.5 text-[14px]",
                      i > 0 && "border-t border-[#dedede]",
                      billingSame === same ? "relative z-[1] bg-terracotta/[0.04] shadow-[inset_0_0_0_1.5px_var(--terracotta)]" : "hover:bg-[#fafafa]"
                    )}
                  >
                    <input
                      type="radio"
                      name="co-billing"
                      className="sr-only"
                      checked={billingSame === same}
                      onChange={() => setBillingSame(same)}
                    />
                    <Dot on={billingSame === same} />
                    {label}
                  </label>
                ))}
                {!billingSame && (
                  <div className={groupPanel}>
                    <AddressFields
                      value={billingDraft}
                      onChange={setBillingDraft}
                      errors={attempted ? billingErrors : {}}
                      countries={deliveryCountries}
                    />
                  </div>
                )}
              </div>
            </section>

            <section aria-labelledby="co-gst">
              <label className="flex cursor-pointer items-center gap-3">
                <input type="checkbox" className="sr-only" checked={gstInvoice} onChange={(e) => setGstInvoice(e.target.checked)} />
                <Dot on={gstInvoice} square />
                <span id="co-gst" className="text-[14px] font-semibold">
                  Issue a GST invoice
                </span>
              </label>
              <ul className="ml-[30px] mt-3 list-disc space-y-2 pl-4 text-[13px] leading-snug text-[#707070] marker:text-charcoal">
                <li>Please ensure that your billing address matches your GST registered address.</li>
                <li>Issuing a GST invoice will change your order delivery date to {gstDeliveryDate}.</li>
                <li>GST invoice will be generated within 2 working days.</li>
              </ul>
              {gstInvoice && (
                <div className="ml-[30px] mt-4">
                  <FloatInput
                    label="GSTIN"
                    value={gstin}
                    maxLength={15}
                    autoFocus
                    className="font-mono uppercase"
                    onChange={(e) => setGstin(e.target.value.toUpperCase().replace(/[^0-9A-Z]/g, ""))}
                    error={gstinError && (attempted || gstinClean) ? gstinError : undefined}
                  />
                </div>
              )}
            </section>

            {/* Phones: discount + total right above the button, as on the reference checkout */}
            <div className="space-y-4 lg:hidden">
              <MobileDiscount offers={(quote?.offers ?? []).filter((o) => o.eligible && !coupons.includes(o.code)).length}>{discount}</MobileDiscount>
              <div className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-3">
                  {orderLines[0] && <Thumb item={orderLines[0]} size="sm" />}
                  <span>
                    <span className="block text-[17px] font-semibold">Total</span>
                    <span className="block text-[12.5px] text-[#707070]">
                      {localTotals.itemCount} {localTotals.itemCount === 1 ? "item" : "items"}
                    </span>
                  </span>
                </span>
                <span className="text-right">
                  <span className="mr-1.5 text-[11.5px] text-[#707070]">INR</span>
                  <span className="text-[20px] font-bold">{formatPrice(total)}</span>
                </span>
              </div>
            </div>

            {/* Messages, then Pay now */}
            <div className="space-y-3">
              {placeError && <Notice>{placeError}</Notice>}
              {payNotice && !placing && <Notice>{payNotice}</Notice>}
              {codBlocked && cod?.message && <Notice>{cod.message}</Notice>}
              {hasSoldOut && (
                <Notice>
                  Some items are sold out.{" "}
                  <Link href="/cart" className="font-semibold underline underline-offset-4">
                    Update your bag
                  </Link>{" "}
                  to continue.
                </Notice>
              )}
              {demoLines.length > 0 && (
                <Notice>
                  {demoLines.map((l) => `${l.title} (${l.set?.label})`).join(", ")}{" "}
                  {demoLines.length === 1 ? "isn’t" : "aren’t"} available to order online yet.{" "}
                  <button type="button" onClick={removeDemoLines} className="font-semibold underline underline-offset-4">
                    Remove and continue
                  </button>
                </Notice>
              )}
              {attempted && signedIn && !chosen && <FieldError>Fill in the delivery address above.</FieldError>}
              {courierBlocked && (
                <FieldError>{`Sorry, we can't deliver to PIN code ${deliveryPin} yet. Please use another address.`}</FieldError>
              )}
              {courier && courier.serviceable === false && !courier.blockOrders && (
                <p className="text-[12.5px] leading-relaxed text-[#707070]">
                  Delivery to PIN code {deliveryPin} may take a few extra days.
                </p>
              )}

              <button
                type="button"
                onClick={submit}
                disabled={placing || (quoting && Boolean(chosen))}
                className="flex h-[52px] w-full items-center justify-center gap-2 rounded-[5px] bg-terracotta px-6 text-[16px] font-semibold text-white transition hover:bg-terracotta-dark active:scale-[0.995] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-70"
              >
                <Lock className="h-4 w-4" strokeWidth={2.2} aria-hidden />
                {payLabel}
              </button>
              <p className="text-center text-[12px] leading-relaxed text-[#707070]">
                By placing your order you agree to our{" "}
                <Link href="/pages/terms-and-conditions" className="underline underline-offset-2 hover:text-terracotta">
                  Terms
                </Link>{" "}
                and{" "}
                <Link href="/pages/privacy-policy" className="underline underline-offset-2 hover:text-terracotta">
                  Privacy Policy
                </Link>
                .
              </p>
            </div>

            <nav aria-label="Store policies" className="flex flex-wrap gap-x-5 gap-y-2 border-t border-[#dedede] pt-5 text-[12.5px]">
              {[
                ["Refund policy", "/pages/returns-exchanges"],
                ["Shipping", "/pages/shipping-policy"],
                ["Privacy policy", "/pages/privacy-policy"],
                ["Terms of service", "/pages/terms-and-conditions"],
                ["Contact", "/pages/contact-us"],
              ].map(([label, href]) => (
                <Link key={href} href={href} className="text-terracotta underline underline-offset-4 hover:text-terracotta-dark">
                  {label}
                </Link>
              ))}
            </nav>
          </div>
        </div>

        {/* Desktop: the order summary on a soft panel to the right */}
        <aside className="hidden border-l border-[#dedede] bg-[#f5f5f5] lg:block" aria-label="Order summary">
          <div className="sticky top-0 max-w-[520px] py-11 pl-12 pr-8">{summary}</div>
        </aside>
      </div>
    </div>
  );
}

const STANDARD_DELIVERY_DAYS = 7;
const GST_EXTRA_WORKING_DAYS = 2;

function gstDeliveryDateLabel(): string {
  const d = new Date();
  d.setDate(d.getDate() + STANDARD_DELIVERY_DAYS);
  let added = 0;
  while (added < GST_EXTRA_WORKING_DAYS) {
    d.setDate(d.getDate() + 1);
    if (d.getDay() !== 0) added += 1;
  }
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function BagLink({ className }: { className?: string }) {
  return (
    <Link href="/cart" aria-label="Back to your bag" className={cn("relative p-1.5 text-charcoal hover:text-terracotta", className)}>
      <ShoppingBag className="h-[22px] w-[22px]" strokeWidth={1.6} />
    </Link>
  );
}

function Notice({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-md border border-terracotta/30 bg-terracotta/5 px-3.5 py-3 text-[13px] leading-relaxed text-charcoal" role="alert">
      {children}
    </p>
  );
}

function Thumb({ item, size = "md" }: { item: CartItem; size?: "sm" | "md" }) {
  const box = size === "sm" ? "h-11 w-11" : "h-16 w-16";
  return (
    <span className={cn("relative block shrink-0 overflow-hidden rounded-lg border border-[#dedede] bg-white", box)}>
      {item.image && (
        <StoreImage src={item.image.url} alt={item.image.alt || item.title} fill className="object-cover" sizes="64px" />
      )}
    </span>
  );
}

function PayRow({
  on,
  onSelect,
  title,
  subtitle,
  right,
  disabled = false,
  border = false,
  children,
}: {
  on: boolean;
  onSelect: () => void;
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
  disabled?: boolean;
  border?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <div className={cn(border && "border-t border-[#dedede]")}>
      <label
        className={cn(
          "flex items-center gap-3 px-4 py-3.5 transition-colors",
          disabled ? "cursor-not-allowed opacity-55" : "cursor-pointer",
          on ? "z-[1] bg-terracotta/[0.04] shadow-[inset_0_0_0_1.5px_var(--terracotta)]" : !disabled && "hover:bg-[#fafafa]"
        )}
      >
        <input type="radio" name="co-payment" className="sr-only" checked={on} disabled={disabled} onChange={onSelect} />
        <Dot on={on} />
        <span className="min-w-0 flex-1">
          <span className="block text-[14px] font-medium leading-snug">{title}</span>
          {subtitle && <span className="block text-[12.5px] text-[#707070]">{subtitle}</span>}
        </span>
        {right && <span className="hidden shrink-0 sm:block">{right}</span>}
      </label>
      {on && !disabled && children && <div className="border-t border-[#dedede] bg-[#f5f5f5] px-4 py-4">{children}</div>}
    </div>
  );
}

function MobileDiscount({ children, offers = 0 }: { children: React.ReactNode; offers?: number }) {
  const [open, setOpen] = useState(false);
  if (open) return <div>{children}</div>;
  return (
    <button
      type="button"
      onClick={() => setOpen(true)}
      className="inline-flex h-10 items-center gap-2 rounded-md border border-[#d9d9d9] px-3.5 text-[13.5px] font-medium"
    >
      <Tag className="h-4 w-4" strokeWidth={1.8} aria-hidden /> Add discount
      {offers > 0 ? (
        <span className="rounded-full bg-success/10 px-2 py-0.5 text-[11.5px] font-semibold text-success">
          {offers} {offers === 1 ? "offer" : "offers"}
        </span>
      ) : null}
    </button>
  );
}

function OfferList({
  offers,
  applied,
  full,
  busy,
  onApply,
}: {
  offers: CouponOffer[];
  applied: string[];
  full: boolean;
  busy: boolean;
  onApply: (code: string) => void;
}) {
  const [all, setAll] = useState(false);
  const list = offers.filter((o) => !applied.includes(o.code));
  if (list.length === 0) return null;
  const shown = all ? list : list.slice(0, 2);
  return (
    <div className="mt-3 space-y-2" aria-label="Available offers">
      {shown.map((o) => (
        <div
          key={o.code}
          className={cn(
            "flex items-center gap-3 border border-[#dedede] bg-white px-3.5 py-3",
            o.eligible ? "" : "bg-[#fafafa]"
          )}
        >
          <Tag className={cn("h-4 w-4 shrink-0", o.eligible ? "text-success" : "text-[#9a9a9a]")} strokeWidth={1.8} aria-hidden />
          <div className="min-w-0 flex-1">
            <p className={cn("text-[13px] font-bold tracking-wide", o.eligible ? "text-success" : "text-[#707070]")}>{o.code}</p>
            <p className="mt-0.5 flex items-start gap-1.5 text-[12px] leading-snug text-charcoal">
              <span aria-hidden className="mt-[6px] h-1 w-1 shrink-0 rounded-full bg-charcoal" />
              {offerLine(o)}
            </p>
            {!o.eligible && offerHint(o) ? (
              <p className="mt-1 text-[11.5px] font-semibold text-[#b25e09]">{offerHint(o)}</p>
            ) : null}
          </div>
          <button
            type="button"
            disabled={!o.eligible || full || busy}
            onClick={() => onApply(o.code)}
            className={cn(
              "h-9 shrink-0 rounded-[5px] px-4 text-[12px] font-bold tracking-[0.08em] transition",
              o.eligible && !full
                ? "bg-terracotta text-white hover:bg-terracotta-dark disabled:opacity-60"
                : "cursor-not-allowed border border-[#dedede] bg-white text-[#9a9a9a]"
            )}
          >
            APPLY
          </button>
        </div>
      ))}
      {list.length > 2 ? (
        <button
          type="button"
          onClick={() => setAll((v) => !v)}
          className="text-[12.5px] font-semibold text-terracotta underline underline-offset-4"
        >
          {all ? "Show fewer offers" : `View all ${list.length} offers`}
        </button>
      ) : null}
    </div>
  );
}

function DiscountBox({
  offers,
  coupons,
  codeCoupons,
  autoCoupons,
  error,
  busy,
  onApply,
  onRemove,
}: {
  offers: CouponOffer[];
  coupons: string[];
  codeCoupons: { code: string; discountAmount: number }[];
  autoCoupons: { code: string; description: string; discountAmount: number }[];
  error: string | null;
  busy: boolean;
  onApply: (code: string) => void;
  onRemove: (code: string) => void;
}) {
  const [input, setInput] = useState("");
  const value = input.trim().toUpperCase();
  return (
    <div>
      {coupons.length < MAX_COUPONS && (
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!value) return;
            onApply(value);
            setInput("");
          }}
        >
          <FloatInput
            label="Discount code"
            wrapClassName="min-w-0 flex-1"
            value={input}
            onChange={(e) => setInput(e.target.value.toUpperCase())}
            autoCapitalize="characters"
          />
          <button
            type="submit"
            disabled={!value || busy}
            className={cn(
              "h-[48px] shrink-0 rounded-[5px] px-5 text-[14px] font-semibold transition",
              value ? "bg-charcoal text-white hover:bg-black" : "border border-[#d9d9d9] bg-[#ededed] text-[#8a8a8a]"
            )}
          >
            Apply
          </button>
        </form>
      )}
      {error && (
        <p className="mt-2 text-[13px] text-terracotta" role="alert">
          {error}
        </p>
      )}
      {(codeCoupons.length > 0 || autoCoupons.length > 0) && (
        <ul className="mt-3 flex flex-wrap gap-2">
          {codeCoupons.map((c) => (
            <li
              key={c.code}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#ededed] py-1.5 pl-2.5 pr-1.5 text-[12.5px] font-semibold"
            >
              <Tag className="h-3.5 w-3.5" strokeWidth={2} aria-hidden />
              {c.code}
              <button
                type="button"
                aria-label={`Remove ${c.code}`}
                onClick={() => onRemove(c.code)}
                className="grid h-5 w-5 place-items-center rounded hover:bg-black/10"
              >
                <X className="h-3.5 w-3.5" aria-hidden />
              </button>
            </li>
          ))}
          {autoCoupons.map((c) => (
            <li key={c.code} className="inline-flex items-center gap-1.5 rounded-md bg-success/10 px-2.5 py-1.5 text-[12.5px] font-semibold text-success">
              <Tag className="h-3.5 w-3.5" strokeWidth={2} aria-hidden />
              {c.description || c.code} · auto applied
            </li>
          ))}
        </ul>
      )}
      <OfferList
        offers={offers}
        applied={coupons}
        full={coupons.length >= MAX_COUPONS}
        busy={busy}
        onApply={onApply}
      />
    </div>
  );
}

interface GiftCost {
  amount: number;
  pieces: number;
  units: number;
  unitPrice: number;
  chargeMode: GiftWrapOption["chargeMode"];
  estimate: boolean;
}

/** "3 pcs × ₹50" / "2 boxes × ₹120" / "3 pcs · per order". */
function giftCostDetail(c: GiftCost): string {
  const pcs = `${c.pieces} ${c.pieces === 1 ? "pc" : "pcs"}`;
  if (c.chargeMode === "per_item") return c.unitPrice > 0 ? `${pcs} × ${formatPrice(c.unitPrice)}` : pcs;
  if (c.chargeMode === "per_box") return `${pcs} · ${c.units} ${c.units === 1 ? "box" : "boxes"} × ${formatPrice(c.unitPrice)}`;
  return `${pcs} · per order`;
}

function Summary({
  items,
  quote,
  subtotal,
  total,
  hasAddress,
  quoting,
  payment,
  cod,
  priceChanged,
  discount,
  gift,
  giftCost,
  giftQtyOf,
  unavailableIds,
  noWrapIds,
  onToggleGift,
  onRemove,
  onQuantity,
}: {
  items: CartItem[];
  quote: Quote | null;
  subtotal: number;
  total: number;
  hasAddress: boolean;
  quoting: boolean;
  payment: PaymentChoice;
  cod: Quote["cod"] | null;
  priceChanged: boolean;
  discount: React.ReactNode;
  /** The wrap the per-line switches price at (null = gift wrap off). */
  gift: GiftWrapOption | null;
  giftCost: GiftCost | null;
  giftQtyOf: (item: CartItem) => number;
  unavailableIds: string[];
  noWrapIds: string[];
  onToggleGift: (id: string, on: boolean) => void;
  onRemove: (id: string) => void;
  onQuantity: (id: string, quantity: number) => void;
}) {
  const count = items.reduce((n, i) => n + i.quantity, 0);
  const discounts =
    quote?.coupons && quote.coupons.length > 0
      ? quote.coupons.map((c) => ({ label: c.auto ? c.description || c.code : c.code, amount: c.discountAmount }))
      : quote && quote.discountAmount > 0
        ? [{ label: quote.couponCode || "Discount", amount: quote.discountAmount }]
        : [];
  return (
    <div>
      <ul className="max-h-[44vh] space-y-4 overflow-y-auto pb-1 pr-1 pt-2">
        {items.map((item) => {
          const unavailable = unavailableIds.includes(item.id);
          const canWrap =
            Boolean(gift) && !item.set && !unavailable && item.availability !== "Sold Out" && !noWrapIds.includes(item.id);
          const wrapped = Boolean(item.giftWrap) && canWrap;
          return (
            <li
              key={item.id}
              className={cn(
                "flex items-start gap-3.5",
                unavailable && "-mx-2 rounded-md border border-terracotta/25 bg-terracotta/[0.04] px-2 py-2"
              )}
            >
              <span className={cn("relative", unavailable && "opacity-60")}>
                <Thumb item={item} />
                <span className="absolute -right-2 -top-2 grid h-[22px] min-w-[22px] place-items-center rounded-full bg-charcoal px-1 text-[11.5px] font-semibold text-white">
                  {item.quantity}
                </span>
              </span>
              <span className="min-w-0 flex-1 pt-0.5">
                <span className="line-clamp-2 text-[13.5px] font-medium leading-snug">{item.title}</span>
                <span className="mt-0.5 block text-[12.5px] text-[#707070]">
                  Size {sizeLabel(item.size)}
                  {item.set ? ` · ${item.set.label}` : ""}
                </span>
                {unavailable && <span className="mt-0.5 block text-[12px] font-semibold text-terracotta">No longer available, remove it to continue</span>}
                {item.availability === "Sold Out" && !unavailable && (
                  <span className="block text-[12px] font-semibold text-terracotta">Sold out</span>
                )}
                {!unavailable && item.availability !== "Sold Out" && (
                  <span className="mt-1.5 flex w-fit items-center border border-[#d9d9d9]">
                    <button
                      type="button"
                      aria-label={`Decrease quantity of ${item.title}`}
                      disabled={item.quantity <= 1}
                      onClick={() => onQuantity(item.id, item.quantity - 1)}
                      className="grid h-7 w-7 place-items-center hover:text-terracotta disabled:opacity-35 disabled:hover:text-inherit"
                    >
                      <Minus className="h-3 w-3" strokeWidth={2} aria-hidden />
                    </button>
                    <span className="min-w-6 text-center text-[12.5px] tabular-nums" aria-live="polite">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      aria-label={`Increase quantity of ${item.title}`}
                      disabled={item.quantity >= MAX_QUANTITY}
                      onClick={() => onQuantity(item.id, item.quantity + 1)}
                      className="grid h-7 w-7 place-items-center hover:text-terracotta disabled:opacity-35 disabled:hover:text-inherit"
                    >
                      <Plus className="h-3 w-3" strokeWidth={2} aria-hidden />
                    </button>
                  </span>
                )}
                {canWrap && gift && (
                  <button
                    type="button"
                    role="switch"
                    aria-checked={wrapped}
                    aria-label={`Gift wrap ${item.title}`}
                    onClick={() => onToggleGift(item.id, !wrapped)}
                    className="group mt-1.5 inline-flex max-w-full items-center gap-1.5 text-left text-[12px]"
                  >
                    <span
                      className={cn(
                        "grid h-[15px] w-[15px] shrink-0 place-items-center rounded-[3px] border",
                        wrapped ? "border-terracotta bg-terracotta text-white" : "border-[#c4c4c4] bg-white group-hover:border-terracotta"
                      )}
                    >
                      {wrapped && <Check className="h-2.5 w-2.5" strokeWidth={3.2} aria-hidden />}
                    </span>
                    <Gift className="h-3.5 w-3.5 shrink-0 text-terracotta" strokeWidth={1.8} aria-hidden />
                    <span>
                      <span className="font-semibold text-terracotta">{wrapped ? "Gift wrapped" : "Gift wrap"}</span>
                      <span className="text-[#707070]"> · {giftLinePrice(gift, wrapped ? giftQtyOf(item) : item.quantity, wrapped)}</span>
                    </span>
                  </button>
                )}
              </span>
              <span className="flex shrink-0 flex-col items-end gap-1 pt-0.5">
                <span className="text-[13.5px] font-medium tabular-nums">{formatPrice(item.price * item.quantity)}</span>
                <button
                  type="button"
                  onClick={() => onRemove(item.id)}
                  aria-label={`Remove ${item.title}, size ${sizeLabel(item.size)}`}
                  className={cn(
                    "inline-flex items-center gap-1 text-[12px] underline underline-offset-2 hover:text-terracotta",
                    unavailable ? "font-semibold text-terracotta" : "text-[#707070]"
                  )}
                >
                  <Trash2 className="h-3 w-3" strokeWidth={1.8} aria-hidden /> Remove
                </button>
              </span>
            </li>
          );
        })}
      </ul>

      <div className="mt-6 hidden lg:block">{discount}</div>

      <dl className="mt-6 space-y-2.5 text-[14px]">
        <div className="flex justify-between gap-4">
          <dt>
            Subtotal · {count} {count === 1 ? "item" : "items"}
          </dt>
          <dd>{formatPrice(subtotal)}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt>Shipping</dt>
          <dd className={cn(!quote && "text-[13px] text-[#707070]")}>
            {quote
              ? quote.shippingAmount === 0
                ? "FREE"
                : formatPrice(quote.shippingAmount)
              : hasAddress && quoting
                ? "Calculating…"
                : "Enter shipping address"}
          </dd>
        </div>
        {giftCost && (
          <div className="flex justify-between gap-4">
            <dt>
              Gift wrap <span className="text-[12.5px] text-[#707070]">({giftCostDetail(giftCost)})</span>
            </dt>
            <dd>{giftCost.amount > 0 ? formatPrice(giftCost.amount) : "FREE"}</dd>
          </div>
        )}
        {quote && payment === "cod" && (quote.codFeeAmount ?? 0) > 0 && (
          <div className="flex justify-between gap-4">
            <dt>{COD_FEE_LABEL}</dt>
            <dd>{formatPrice(quote.codFeeAmount ?? 0)}</dd>
          </div>
        )}
        {discounts.map((d) => (
          <div key={d.label} className="flex justify-between gap-4">
            <dt className="flex items-center gap-1.5">
              Discount
              <span className="inline-flex items-center gap-1 text-[12.5px] text-[#707070]">
                <Tag className="h-3 w-3" strokeWidth={2} aria-hidden /> {d.label}
              </span>
            </dt>
            <dd className="text-success">−{formatPrice(d.amount)}</dd>
          </div>
        ))}
        <div className="!mt-4 flex items-baseline justify-between gap-4">
          <dt className="text-[19px] font-semibold">Total</dt>
          <dd>
            <span className="mr-1.5 text-[12px] text-[#707070]">INR</span>
            <span className="text-[22px] font-bold tracking-[-0.01em]">{formatPrice(total)}</span>
          </dd>
        </div>
        <p className="!mt-1 text-right text-[12px] text-[#707070]">Inclusive of all taxes</p>
        {quote && payment === "cod" && cod?.codAvailable && cod.advanceAmount > 0 && (
          <div className="mt-2 space-y-1.5 rounded-md border border-[#dedede] bg-white p-3 text-[13px]">
            <div className="flex justify-between">
              <dt>Advance, paid online now</dt>
              <dd className="font-semibold">{formatPrice(cod.advanceAmount)}</dd>
            </div>
            <div className="flex justify-between">
              <dt>Cash on delivery</dt>
              <dd>{formatPrice(cod.payOnDelivery)}</dd>
            </div>
          </div>
        )}
      </dl>
      {priceChanged && <p className="mt-3 text-[12.5px] text-[#707070]">Prices were updated to the latest from the store.</p>}
      <ul className="mt-8 grid grid-cols-3 gap-2 border-t border-[#e5e5e5] pt-5 text-center text-[11.5px] leading-tight text-[#707070]">
        <li className="flex flex-col items-center gap-1.5">
          <Lock className="h-4 w-4" strokeWidth={1.6} aria-hidden /> Secure payment
        </li>
        <li className="flex flex-col items-center gap-1.5">
          <RotateCcw className="h-4 w-4" strokeWidth={1.6} aria-hidden /> Easy returns
        </li>
        <li className="flex flex-col items-center gap-1.5">
          <Truck className="h-4 w-4" strokeWidth={1.6} aria-hidden /> Tracked delivery
        </li>
      </ul>
    </div>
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
  const stepper = "grid h-7 w-7 place-items-center rounded border border-[#d9d9d9] bg-white disabled:opacity-40";

  return (
    <div className="space-y-3">
      {boxes.map((box, boxIndex) => {
        const pieces = Object.values(box.qty).reduce((n, q) => n + q, 0);
        const over = capacity !== null && pieces > capacity;
        return (
          <div key={boxIndex} className="rounded-md border border-[#d9d9d9] bg-white p-3">
            <div className="mb-2 flex items-center justify-between">
              <p className="text-[12.5px] font-semibold">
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
                        {l.title} · {sizeLabel(l.size)}
                      </span>
                      <span className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          aria-label={`One less ${l.title} in box ${boxIndex + 1}`}
                          disabled={inBox <= 0}
                          onClick={() => setQty(boxIndex, l.line, inBox - 1)}
                          className={stepper}
                        >
                          <Minus className="h-3.5 w-3.5" aria-hidden />
                        </button>
                        <span className="w-5 text-center tabular-nums">{inBox}</span>
                        <button
                          type="button"
                          aria-label={`One more ${l.title} in box ${boxIndex + 1}`}
                          disabled={left <= 0}
                          onClick={() => setQty(boxIndex, l.line, inBox + 1)}
                          className={stepper}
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
                className="mt-2 h-10 w-full rounded-md border border-[#d9d9d9] px-3 text-[13px]"
              />
            )}
          </div>
        );
      })}
      {boxes.length < 30 && (
        <button
          type="button"
          className="text-[13px] font-medium underline underline-offset-4"
          onClick={() => onChange([...boxes, { qty: {}, message: "" }])}
        >
          + Add another box
        </button>
      )}
    </div>
  );
}
