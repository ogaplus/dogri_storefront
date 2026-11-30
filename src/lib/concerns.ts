import type { ConcernKind, ConcernStatus } from "@/types/account";

/** Shopper-facing words for returns, exchanges and concerns (codes match the database). */
export const CANCEL_REASONS: { value: string; label: string }[] = [
  { value: "changed_mind", label: "Changed my mind" },
  { value: "ordered_by_mistake", label: "Ordered by mistake" },
  { value: "wrong_size", label: "Ordered the wrong size" },
  { value: "wrong_address", label: "Wrong delivery address" },
  { value: "delivery_too_late", label: "Delivery is too late" },
  { value: "found_cheaper", label: "Found it cheaper elsewhere" },
  { value: "other", label: "Other" },
];

export const CONCERN_REASONS: Record<ConcernKind, { value: string; label: string }[]> = {
  return: [
    { value: "size_issue", label: "Size doesn't fit" },
    { value: "damaged", label: "Arrived damaged or defective" },
    { value: "wrong_item", label: "Received the wrong item" },
    { value: "not_as_described", label: "Different from the photos or description" },
    { value: "quality", label: "Quality not as expected" },
    { value: "changed_mind", label: "No longer needed" },
    { value: "other", label: "Other" },
  ],
  exchange: [
    { value: "size_issue", label: "Need a different size" },
    { value: "damaged", label: "Arrived damaged — need a replacement" },
    { value: "wrong_item", label: "Received the wrong item" },
    { value: "other", label: "Other" },
  ],
  issue: [
    { value: "not_received", label: "Order not received yet" },
    { value: "missing_item", label: "An item is missing" },
    { value: "damaged", label: "Item damaged" },
    { value: "payment", label: "Payment or refund problem" },
    { value: "delivery", label: "Delivery or courier problem" },
    { value: "gift_wrap", label: "Gift wrap problem" },
    { value: "other", label: "Something else" },
  ],
};

export function reasonLabel(kind: ConcernKind, code: string): string {
  return CONCERN_REASONS[kind].find((r) => r.value === code)?.label ?? code.replace(/_/g, " ");
}

export const KIND_LABEL: Record<ConcernKind, string> = {
  return: "Return",
  exchange: "Exchange",
  issue: "Concern",
};

export const STATUS_LABEL: Record<ConcernStatus, string> = {
  open: "Received",
  in_review: "Being reviewed",
  approved: "Approved",
  rejected: "Not approved",
  resolved: "Resolved",
  closed: "Closed",
};

export const STATUS_TONE: Record<ConcernStatus, string> = {
  open: "bg-amber-100 text-amber-900",
  in_review: "bg-sky-100 text-sky-900",
  approved: "bg-emerald-100 text-emerald-900",
  rejected: "bg-rose-100 text-rose-900",
  resolved: "bg-emerald-100 text-emerald-900",
  closed: "bg-charcoal/10 text-charcoal",
};

export const RESOLUTION_LABEL: Record<string, string> = {
  refund: "Refund",
  replacement: "Replacement",
  exchange: "Exchange",
  store_credit: "Store credit",
  no_action: "No action needed",
};

/** Sizes a shopper can ask for in an exchange (the store sells these). */
export const EXCHANGE_SIZES = ["XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL", "5XL"];
