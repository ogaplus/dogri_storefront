import { BRAND } from "@/lib/constants";
import { groupIdFromHash, itemIdFromGroup } from "@/lib/dogri/feed/id-format";
import type { OrderDetail } from "@/types/account";

export interface TrackedLine {
  handle: string;
  title: string;
  size: string;
  price: number;
  quantity: number;
  options?: { code: string }[];
}

interface TrackedOrder {
  transaction_id: string;
  shipping: number;
  tax: number;
  coupon?: string;
}

type EventName = "view_item" | "add_to_cart" | "begin_checkout" | "purchase";

declare global {
  interface Window {
    dataLayer?: unknown[];
    dogriTags?: { ga4: string[]; meta: string[] };
    gtag?: (...args: unknown[]) => void;
    fbq?: (...args: unknown[]) => void;
  }
}

const CURRENCY = "INR";
const SENT_ORDERS_KEY = "dogri-tracked-orders";
const SENT_ORDERS_KEPT = 20;

const META_EVENTS: Record<EventName, string> = {
  view_item: "ViewContent",
  add_to_cart: "AddToCart",
  begin_checkout: "InitiateCheckout",
  purchase: "Purchase",
};

const groupIds = new Map<string, Promise<string>>();

function groupId(handle: string): Promise<string> {
  let id = groupIds.get(handle);
  if (!id) {
    id = crypto.subtle
      .digest("SHA-1", new TextEncoder().encode(handle))
      .then((bytes) =>
        groupIdFromHash([...new Uint8Array(bytes)].map((byte) => byte.toString(16).padStart(2, "0")).join(""))
      );
    groupIds.set(handle, id);
  }
  return id;
}

function feedCode({ size: code, options }: TrackedLine): string {
  const [size] = code.split("/");
  return !options?.length || options.some((option) => option.code === size) ? size : code;
}

async function toItem(line: TrackedLine) {
  const group = await groupId(line.handle);
  return {
    item_id: itemIdFromGroup(group, feedCode(line)),
    item_group_id: group,
    item_name: line.title,
    item_brand: BRAND.name,
    item_variant: line.size,
    price: line.price,
    quantity: line.quantity,
  };
}

async function push(event: EventName, lines: TrackedLine[], value: number, order?: TrackedOrder) {
  const items = await Promise.all(lines.map(toItem));
  const dataLayer = (window.dataLayer ??= []);
  dataLayer.push({ ecommerce: null, meta: null });
  const ecommerce = { currency: CURRENCY, value, ...order, items };
  const meta = {
    content_type: "product",
    content_ids: items.map((item) => item.item_id),
    contents: items.map((item) => ({ id: item.item_id, quantity: item.quantity, item_price: item.price })),
    num_items: items.reduce((count, item) => count + item.quantity, 0),
    currency: CURRENCY,
    value,
  };
  dataLayer.push({ event, ecommerce, meta });
  const tags = window.dogriTags;
  if (tags?.ga4.length) window.gtag?.("event", event, { ...ecommerce, send_to: tags.ga4 });
  tags?.meta.forEach((id) =>
    window.fbq?.("trackSingle", id, META_EVENTS[event], meta, order ? { eventID: order.transaction_id } : undefined)
  );
}

let queue: Promise<void> = Promise.resolve();

function send(event: EventName, lines: TrackedLine[], value: number, order?: TrackedOrder) {
  if (lines.length === 0) return;
  queue = queue.then(() => push(event, lines, value, order)).catch(() => undefined);
}

const linesValue = (lines: TrackedLine[]) => lines.reduce((sum, line) => sum + line.price * line.quantity, 0);

function safely(work: () => void) {
  try {
    if (typeof window !== "undefined") work();
  } catch {
    return;
  }
}

export function trackViewItem(line: TrackedLine) {
  safely(() => send("view_item", [line], linesValue([line])));
}

export function trackAddToCart(line: TrackedLine) {
  safely(() => {
    if (line.quantity > 0) send("add_to_cart", [line], linesValue([line]));
  });
}

export function trackBeginCheckout(lines: TrackedLine[]) {
  safely(() => send("begin_checkout", lines, linesValue(lines)));
}

function firstTime(orderNumber: string): boolean {
  try {
    const saved: unknown = JSON.parse(window.localStorage.getItem(SENT_ORDERS_KEY) ?? "[]");
    const sent = Array.isArray(saved) ? saved : [];
    if (sent.includes(orderNumber)) return false;
    window.localStorage.setItem(SENT_ORDERS_KEY, JSON.stringify([...sent, orderNumber].slice(-SENT_ORDERS_KEPT)));
  } catch {
    return true;
  }
  return true;
}

function orderLines(order: OrderDetail, bag: TrackedLine[]): TrackedLine[] {
  return order.items.flatMap((item) =>
    item.handle
      ? [
          {
            handle: item.handle,
            title: item.title,
            size: item.size,
            price: item.unitPrice,
            quantity: item.quantity,
            options: bag.find((line) => line.handle === item.handle)?.options,
          },
        ]
      : []
  );
}

export function trackPurchase(order: OrderDetail, bag: TrackedLine[] = []) {
  safely(() => {
    const lines = orderLines(order, bag);
    if (lines.length === 0 || !firstTime(order.number)) return;
    send("purchase", lines, order.total, {
      transaction_id: order.number,
      shipping: order.shippingAmount,
      tax: order.taxAmount,
      ...(order.couponCode ? { coupon: order.couponCode } : {}),
    });
  });
}
