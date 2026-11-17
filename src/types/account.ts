/** Shapes returned by the website's /api/account/* routes (DOGRI store-account). */

export interface Customer {
  email: string;
  name: string;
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

export type AddressInput = Omit<Address, "id" | "isDefault">;

export interface QuoteItem {
  lineNumber: number;
  handle: string | null;
  title: string;
  size: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

export interface Quote {
  items: QuoteItem[];
  subtotal: number;
  shippingAmount: number;
  discountAmount: number;
  couponCode: string;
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
  customerName: string;
  customerPhone: string;
  shippingAddress: Omit<Address, "id" | "isDefault">;
  courierName: string;
  trackingNumber: string;
  trackingUrl: string;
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
}
