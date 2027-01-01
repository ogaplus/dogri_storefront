/** Shapes returned by the website's /api/account/* routes (DOGRI store-account). */

export interface Customer {
  email: string;
  name: string;
  phone?: string;
  createdAt: string;
}

export interface Address {
  id: string;
  name: string;
  phone: string;
  line1: string;
  line2: string;
  city: string;
  state: string;
  pincode: string;
  isDefault: boolean;
}

export type AddressInput = Omit<Address, "id" | "isDefault"> & {
  /** ISO code, only for a delivery outside India (missing = India). */
  country?: string;
};

export interface QuoteItem {
  lineNumber: number;
  handle: string | null;
  title: string;
  size: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

export type GiftWrapChargeMode = "per_order" | "per_item" | "per_box";

export interface GiftWrapOption {
  id: string;
  title: string;
  description: string;
  /** per_order = once, per_item = × wrapped pieces, per_box = × boxes. */
  chargeMode: GiftWrapChargeMode;
  price: number;
  /** per_box: most pieces in one box (null = no limit). */
  boxCapacity: number | null;
}

export interface GiftWrapDetail {
  optionId?: string;
  title?: string;
  chargeMode?: GiftWrapChargeMode;
  unitPrice?: number;
  units?: number;
  wrappedPieces?: number;
  notWrappedPieces?: number;
  boxes?: { items: { line: number; title: string; size: string; quantity: number }[]; pieces: number; message: string }[];
  /** Item-by-item gift wrap: which pieces, which wrap, the note for each. */
  selection?: boolean;
  items?: { line: number; title: string; size: string; quantity: number; optionTitle: string; amount: number; message: string }[];
}

/** Can this customer pay cash on delivery, and how much must be paid online first. */
export interface CodCheck {
  codAvailable: boolean;
  reason: string;
  message: string;
  advanceAmount: number;
  payOnDelivery: number;
  advancePercent: number;
  /** Flat COD handling fee added to COD orders (migration 20261212130000); missing on older APIs. */
  codFee?: number;
}

export interface CouponOffer {
  code: string;
  description: string;
  discountType: "percent" | "fixed";
  discountValue: number;
  maxDiscount: number | null;
  minOrder: number;
  stackable: boolean;
  eligible: boolean;
  reason: string | null;
  hint: string | null;
  shortBy: number | null;
}

export interface Quote {
  items: (QuoteItem & { giftWrapAllowed?: boolean })[];
  subtotal: number;
  shippingAmount: number;
  discountAmount: number;
  couponCode: string;
  /** Every coupon applied, including automatic (festive) offers. */
  coupons?: { code: string; description: string; auto: boolean; discountAmount: number }[];
  offers?: CouponOffer[];
  giftWrap?: boolean;
  giftWrapAmount?: number;
  giftWrapDetail?: GiftWrapDetail;
  giftWrapOption?: { available: boolean; title: string; description: string; allowMessage: boolean };
  giftWrapOptions?: GiftWrapOption[];
  cod?: CodCheck;
  /** COD handling fee included in `total` when paying cash on delivery. */
  codFeeAmount?: number;
  total: number;
}

export type PaymentStatus = "pending" | "paid" | "failed" | "refunded";
export type FulfilmentStatus =
  | "unfulfilled"
  | "packed"
  | "shipped"
  | "delivered"
  | "cancelled"
  | "returned";

export interface OrderRow {
  number: string;
  createdAt: string;
  paymentStatus: PaymentStatus;
  fulfilmentStatus: FulfilmentStatus;
  total: number;
  itemCount: number;
  previews: { title: string; imageUrl: string }[];
  /** Order cards (migration 20261201140000); missing on older Store APIs. */
  paymentMethod?: "" | "prepaid" | "cod";
  shipTo?: Partial<Omit<Address, "id" | "isDefault">>;
  courierName?: string;
  trackingUrl?: string;
  items?: { lineNumber: number; title: string; handle: string | null; size: string; imageUrl: string; quantity: number }[];
  actions?: OrderActions | null;
}

export interface OrderPaymentEntry {
  number: string;
  method: string;
  provider: string | null;
  reference: string | null;
  amount: number;
  paidAt: string | null;
  cardNetwork?: string | null;
  cardLast4?: string | null;
  cardType?: string | null;
  cardIssuer?: string | null;
  bank?: string | null;
  wallet?: string | null;
  vpa?: string | null;
}

export interface OrderRefundEntry {
  number: string;
  amount: number;
  status: "requested" | "processed" | "failed";
  reason: string;
  reference: string | null;
  method: string;
  createdAt: string;
  processedAt: string | null;
}

export interface OrderDetail {
  number: string;
  createdAt: string;
  paymentStatus: PaymentStatus;
  fulfilmentStatus: FulfilmentStatus;
  subtotal: number;
  shippingAmount: number;
  taxAmount: number;
  discountAmount: number;
  total: number;
  couponCode: string;
  coupons?: { code: string; amount: number }[];
  paymentMethod?: "" | "prepaid" | "cod";
  codAdvanceAmount?: number;
  /** COD handling fee included in `total`. */
  codFeeAmount?: number;
  giftWrap?: boolean;
  giftWrapAmount?: number;
  giftMessage?: string;
  giftWrapDetail?: GiftWrapDetail;
  billingAddress?: Partial<Omit<Address, "id" | "isDefault">>;
  /** Online amount the order waits for (prepaid total or COD advance). */
  paymentDue?: number;
  paymentExpiresAt?: string | null;
  amountPaid?: number;
  /** The customer can still pay online for this order. */
  awaitingPayment?: boolean;
  gstin?: string;
  customerName: string;
  customerPhone: string;
  shippingAddress: Omit<Address, "id" | "isDefault">;
  courierName: string;
  trackingNumber: string;
  trackingUrl: string;
  shipments?: OrderShipmentView[];
  items: {
    title: string;
    handle: string | null;
    size: string;
    imageUrl: string;
    unitPrice: number;
    quantity: number;
    lineTotal: number;
  }[];
  timeline: { type: "created" | "fulfilment" | "payment"; status: string; at: string }[];
  /** GST included in the prices, split per line and as CGST + SGST or IGST (migration 20261130150000). */
  taxDetail?: TaxDetail | null;
  /** What the customer may do with the order now (store-account merges it into GET orders/:n). */
  actions?: OrderActions;
  paymentLog?: { payments: OrderPaymentEntry[]; refunds: OrderRefundEntry[] } | null;
}

export interface OrderActions {
  canCancel: boolean;
  cancelledAt: string | null;
  cancelledBy: "customer" | "store" | "system" | null;
  cancelReason: string;
  deliveredAt: string | null;
  returnUntil: string | null;
  exchangeUntil: string | null;
  canReturn: boolean;
  canExchange: boolean;
  invoiceAvailable: boolean;
  invoiceNumber: string | null;
  lines: { lineNumber: number; quantity: number; inConcerns: number; returnable: number }[];
  refunds: { number: string; amount: number; status: "requested" | "processed" | "failed"; createdAt: string }[];
  concerns: { number: string; kind: ConcernKind; status: ConcernStatus; createdAt: string; unread: boolean }[];
  returnsPolicy: { returnDays: number; exchangeDays: number; returnsEnabled: boolean; exchangeEnabled: boolean; policyNote: string };
}

export type ConcernKind = "return" | "exchange" | "issue";
export type ConcernStatus = "open" | "in_review" | "approved" | "rejected" | "resolved" | "closed";

export interface Concern {
  id: string;
  number: string;
  orderNumber: string;
  kind: ConcernKind;
  reason: string;
  details: string;
  status: ConcernStatus;
  resolution: string;
  refundAmount: number | null;
  createdAt: string;
  updatedAt: string;
  unread: boolean;
  items: {
    lineNumber: number;
    title: string;
    size: string;
    imageUrl: string;
    unitPrice: number;
    quantity: number;
    exchangeSize: string | null;
  }[];
  messages?: { author: "customer" | "store" | "system"; authorName: string; body: string; createdAt: string }[];
}

/** The customer's invoice: the order, its lines and the seller (DOGRI). */
export interface InvoiceData {
  order: OrderDetail & { invoiceNumber: string | null; invoiceIssuedAt: string | null; customerEmail?: string };
  items: { title: string; size: string; unitPrice: number; quantity: number; lineTotal: number }[];
  seller: Record<string, string | null | undefined>;
}

/** A "notify me when available" request for a sold-out size. */
export interface RestockRequest {
  id: string;
  handle: string;
  title: string;
  size: string;
  status: "waiting" | "sent";
  createdAt: string;
  inStock: boolean;
}

export interface TaxDetail {
  included: boolean;
  intraState: boolean;
  sellerState: string;
  buyerState: string;
  lines: { lineNumber: number; hsn: string; rate: number; taxable: number; tax: number }[];
  extras: { label: string; rate: number; taxable: number; tax: number }[];
  taxable: number;
  cgst: number;
  sgst: number;
  igst: number;
  total: number;
}

/** Website bell (store-account /notifications, mig 20261201230000). */
export type NotificationKind = "concern_reply" | "support_reply" | "restock" | "order";

export interface AppNotification {
  id: string;
  kind: NotificationKind;
  title: string;
  body: string;
  /** "/account/orders/DGR-00012", "/products/slug", "#chat" (opens the chat) or "". */
  link: string;
  createdAt: string;
  read: boolean;
}

export interface NotificationFeed {
  unread: number;
  items: AppNotification[];
}

export interface OrderShipmentView {
  number: number;
  status: string;
  courierName: string;
  trackingNumber: string;
  trackingUrl: string;
  estimatedDelivery: string | null;
  trackingEvents?: { at: string; description: string; location: string; status: string | null }[];
}
