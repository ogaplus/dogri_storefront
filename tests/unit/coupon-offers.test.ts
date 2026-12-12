import { describe, expect, it } from "vitest";
import { offerHint, offerLine } from "@/lib/coupon-offers";
import type { CouponOffer } from "@/types/account";

const offer = (over: Partial<CouponOffer> = {}): CouponOffer => ({
  code: "NEW10",
  description: "",
  discountType: "percent",
  discountValue: 10,
  maxDiscount: null,
  minOrder: 0,
  stackable: false,
  eligible: true,
  reason: null,
  hint: null,
  shortBy: null,
  ...over,
});

describe("checkout offer text", () => {
  it("uses the coupon description when there is one", () => {
    expect(offerLine(offer({ description: "Flat 10% off on your first order" }))).toBe("Flat 10% off on your first order");
  });

  it("builds a line from the numbers otherwise", () => {
    expect(offerLine(offer())).toBe("10% off");
    expect(offerLine(offer({ maxDiscount: 500, minOrder: 2999 }))).toBe("10% off up to ₹500/- on orders above ₹2,999/-");
    expect(offerLine(offer({ discountType: "fixed", discountValue: 300, maxDiscount: 500 }))).toBe("₹300/- off");
  });

  it("tells the shopper how far they are from an offer", () => {
    expect(offerHint(offer({ eligible: false, reason: "min_order", shortBy: 500 }))).toBe("Add items worth ₹500/- more to use this");
    expect(offerHint(offer({ eligible: false, reason: "min_order", shortBy: 499.5 }))).toBe("Add items worth ₹500/- more to use this");
    expect(offerHint(offer({ eligible: false, reason: "min_quantity", shortBy: 1 }))).toBe("Add 1 more piece to use this");
    expect(offerHint(offer({ eligible: false, reason: "min_quantity", shortBy: 2 }))).toBe("Add 2 more pieces to use this");
  });

  it("explains payment-only offers", () => {
    expect(offerHint(offer({ eligible: false, reason: "payment", hint: "Coupon X is only for orders paid online." }))).toBe("Pay online to use this");
    expect(offerHint(offer({ eligible: false, reason: "payment", hint: "Coupon X is only for cash on delivery orders." }))).toBe("For cash on delivery orders");
  });
});
