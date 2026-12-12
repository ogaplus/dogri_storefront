"use client";

import { forwardRef } from "react";
import { sizeLabel } from "@/lib/sizes";
import { COD_FEE_LABEL } from "@/lib/constants";
import { formatDate, formatPrice } from "@/lib/utils";
import type { AddressInput, InvoiceData } from "@/types/account";

const INK = "#1c1814";
const MAROON = "#8f2f33";

const ONES = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve",
  "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

function twoDigits(n: number): string {
  return n < 20 ? ONES[n] : `${TENS[Math.floor(n / 10)]}${n % 10 ? ` ${ONES[n % 10]}` : ""}`;
}
function threeDigits(n: number): string {
  const h = Math.floor(n / 100);
  const rest = n % 100;
  return [h ? `${ONES[h]} Hundred` : "", rest ? twoDigits(rest) : ""].filter(Boolean).join(" ");
}
/** Indian system: crore, lakh, thousand. "Rupees Three Thousand Four Hundred Five Only". */
export function rupeesInWords(amount: number): string {
  const rupees = Math.floor(Math.abs(amount));
  const paise = Math.round((Math.abs(amount) - rupees) * 100);
  const parts: string[] = [];
  const crore = Math.floor(rupees / 10_000_000);
  const lakh = Math.floor((rupees % 10_000_000) / 100_000);
  const thousand = Math.floor((rupees % 100_000) / 1000);
  const rest = rupees % 1000;
  if (crore) parts.push(`${threeDigits(crore)} Crore`);
  if (lakh) parts.push(`${twoDigits(lakh)} Lakh`);
  if (thousand) parts.push(`${twoDigits(thousand)} Thousand`);
  if (rest) parts.push(threeDigits(rest));
  const words = parts.join(" ") || "Zero";
  return `Rupees ${words}${paise ? ` and ${twoDigits(paise)} Paise` : ""} Only`;
}

function Address({ address }: { address: AddressInput }) {
  return (
    <div className="leading-[1.55]">
      <p className="font-semibold">{address.name}</p>
      <p>
        {address.line1}
        {address.line2 ? `, ${address.line2}` : ""}
      </p>
      <p>
        {address.city}
        {address.state ? `, ${address.state}` : ""} {address.pincode}
      </p>
      {address.phone ? <p>Phone: {address.phone}</p> : null}
    </div>
  );
}

function Label({ children }: { children: React.ReactNode }) {
  return (
    <p className="mb-1.5 text-[9.5px] font-semibold uppercase tracking-[0.2em]" style={{ color: MAROON }}>
      {children}
    </p>
  );
}

/**
 * The customer's invoice, laid out as one A4 sheet (794 px wide at 96 dpi) so the same element is
 * shown in the preview and captured for the PDF.
 */
export const InvoiceSheet = forwardRef<HTMLDivElement, { data: InvoiceData }>(function InvoiceSheet({ data }, ref) {
  const { order, items, seller } = data;
  const tax = order.taxDetail ?? null;
  const taxInvoice = Boolean(seller.gstin) && (tax?.total ?? order.taxAmount) > 0;
  const billing =
    order.billingAddress && Object.keys(order.billingAddress).length > 0
      ? { ...order.shippingAddress, ...order.billingAddress }
      : order.shippingAddress;
  const addressKey = (a: Record<string, unknown>) =>
    ["name", "line1", "line2", "city", "state", "pincode", "phone"]
      .map((k) => String(a[k] ?? "").trim().toLowerCase())
      .join("|");
  const sameAddress =
    addressKey(billing as unknown as Record<string, unknown>) ===
    addressKey(order.shippingAddress as unknown as Record<string, unknown>);
  const signatureUrl = typeof seller.signatureUrl === "string" ? seller.signatureUrl : "";
  const paidOnline = (order.amountPaid ?? 0) > 0;

  return (
    <div
      ref={ref}
      className="invoice-sheet relative w-[794px] bg-white text-[11.5px]"
      style={{ color: INK, fontFamily: "var(--font-sans, ui-sans-serif, system-ui, sans-serif)" }}
    >
      <div className="h-[6px]" style={{ background: MAROON }} />
      <div className="px-12 pb-10 pt-9">
        {/* Head */}
        <div className="flex items-start justify-between gap-8">
          <div>
            {/* eslint-disable-next-line @next/next/no-img-element -- captured for the PDF, must be a plain same-origin img */}
            <img src="/brand/dogri-logo-maroon.png" alt="Dogri" width={124} height={72} className="h-[72px] w-auto" />
            <div className="mt-3 leading-[1.55]">
              <p className="text-[12.5px] font-semibold">{seller.legalName || "DOGRI"}</p>
              {seller.address && <p className="max-w-[300px] whitespace-pre-line">{seller.address}</p>}
              {(seller.city || seller.state) && <p>{[seller.city, seller.state].filter(Boolean).join(", ")}</p>}
              {seller.gstin && <p>GSTIN: <span className="font-semibold">{seller.gstin}</span></p>}
              {(seller.phone || seller.email) && <p>{[seller.phone, seller.email].filter(Boolean).join("  ·  ")}</p>}
            </div>
          </div>
          <div className="text-right">
            <p className="text-[24px] font-semibold uppercase tracking-[0.18em]" style={{ color: MAROON }}>
              {taxInvoice ? "Tax Invoice" : "Invoice"}
            </p>
            <p className="mt-0.5 text-[10px] uppercase tracking-[0.2em]">Original for recipient</p>
            <table className="ml-auto mt-4 text-left text-[11.5px]">
              <tbody>
                {[
                  ["Invoice no.", order.invoiceNumber ?? "—"],
                  ["Invoice date", order.invoiceIssuedAt ? formatDate(order.invoiceIssuedAt) : "—"],
                  ["Order no.", order.number],
                  ["Order date", formatDate(order.createdAt)],
                  ["Payment", paidOnline ? "Paid online" : "Cash on delivery"],
                ].map(([k, v]) => (
                  <tr key={k}>
                    <td className="py-[2px] pr-4">{k}</td>
                    <td className="py-[2px] text-right font-semibold">{v}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Parties — one box when billing and delivery are the same address */}
        {sameAddress ? (
          <div className="mt-7 overflow-hidden rounded-md border p-4" style={{ borderColor: "#e6dccf", background: "#faf6f0" }}>
            <Label>Bill to / Ship to</Label>
            <Address address={order.shippingAddress} />
            {order.gstin && <p className="mt-1">GSTIN: <span className="font-semibold">{order.gstin}</span></p>}
            {tax && <p className="mt-1">Place of supply: {tax.buyerState || order.shippingAddress.state}</p>}
          </div>
        ) : (
          <div className="mt-7 grid grid-cols-2 gap-0 overflow-hidden rounded-md border" style={{ borderColor: "#e6dccf" }}>
            <div className="p-4" style={{ background: "#faf6f0" }}>
              <Label>Bill to</Label>
              <Address address={billing} />
              {order.gstin && <p className="mt-1">GSTIN: <span className="font-semibold">{order.gstin}</span></p>}
            </div>
            <div className="border-l p-4" style={{ borderColor: "#e6dccf", background: "#faf6f0" }}>
              <Label>Ship to</Label>
              <Address address={order.shippingAddress} />
              {tax && <p className="mt-1">Place of supply: {tax.buyerState || order.shippingAddress.state}</p>}
            </div>
          </div>
        )}

        {/* Items */}
        <table className="mt-7 w-full border-collapse text-[11.5px]">
          <thead>
            <tr className="text-left text-[9.5px] font-semibold uppercase tracking-[0.14em] text-white" style={{ background: MAROON }}>
              <th className="rounded-l-md py-2.5 pl-3 pr-2">#</th>
              <th className="py-2.5 pr-2">Item</th>
              {tax && <th className="py-2.5 pr-2">HSN</th>}
              <th className="py-2.5 pr-2 text-right">Qty</th>
              <th className="py-2.5 pr-2 text-right">Rate</th>
              {tax && <th className="py-2.5 pr-2 text-right">GST</th>}
              <th className="rounded-r-md py-2.5 pr-3 text-right">Amount</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item, i) => {
              const line = tax?.lines.find((l) => l.lineNumber === i + 1);
              return (
                <tr key={i} className="border-b align-top" style={{ borderColor: "#eee5d9" }}>
                  <td className="py-3 pl-3 pr-2">{i + 1}</td>
                  <td className="py-3 pr-2">
                    <p className="font-semibold">{item.title}</p>
                    <p className="text-[10.5px]">Size {sizeLabel(item.size)}</p>
                  </td>
                  {tax && <td className="py-3 pr-2">{line?.hsn || "—"}</td>}
                  <td className="py-3 pr-2 text-right tabular-nums">{item.quantity}</td>
                  <td className="py-3 pr-2 text-right tabular-nums">{formatPrice(item.unitPrice)}</td>
                  {tax && <td className="py-3 pr-2 text-right tabular-nums">{line ? `${line.rate}%` : "—"}</td>}
                  <td className="py-3 pr-3 text-right font-semibold tabular-nums">{formatPrice(item.lineTotal)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>

        {/* Totals */}
        <div className="mt-6 flex items-start justify-between gap-8">
          <div className="max-w-[340px] pt-1">
            {tax && tax.total > 0 && (
              <div>
                <Label>GST summary (included in price)</Label>
                <table className="w-full text-[11px]">
                  <tbody>
                    <tr><td className="py-[2px]">Taxable value</td><td className="text-right tabular-nums">{formatPrice(tax.taxable)}</td></tr>
                    {tax.intraState ? (
                      <>
                        <tr><td className="py-[2px]">CGST</td><td className="text-right tabular-nums">{formatPrice(tax.cgst)}</td></tr>
                        <tr><td className="py-[2px]">SGST</td><td className="text-right tabular-nums">{formatPrice(tax.sgst)}</td></tr>
                      </>
                    ) : (
                      <tr><td className="py-[2px]">IGST</td><td className="text-right tabular-nums">{formatPrice(tax.igst)}</td></tr>
                    )}
                    <tr className="font-semibold"><td className="py-[2px]">Total GST</td><td className="text-right tabular-nums">{formatPrice(tax.total)}</td></tr>
                  </tbody>
                </table>
              </div>
            )}
          </div>
          <dl className="w-[280px] space-y-2">
            <div className="flex justify-between"><dt>Subtotal</dt><dd className="tabular-nums">{formatPrice(order.subtotal)}</dd></div>
            <div className="flex justify-between">
              <dt>Shipping</dt>
              <dd className="tabular-nums">{order.shippingAmount === 0 ? "Free" : formatPrice(order.shippingAmount)}</dd>
            </div>
            {order.giftWrap && (
              <div className="flex justify-between">
                <dt>{order.giftWrapDetail?.title || "Gift wrap"}</dt>
                <dd className="tabular-nums">{order.giftWrapAmount ? formatPrice(order.giftWrapAmount) : "Free"}</dd>
              </div>
            )}
            {(order.codFeeAmount ?? 0) > 0 && (
              <div className="flex justify-between">
                <dt>{COD_FEE_LABEL}</dt>
                <dd className="tabular-nums">{formatPrice(order.codFeeAmount ?? 0)}</dd>
              </div>
            )}
            {order.discountAmount > 0 && (
              <div className="flex justify-between">
                <dt>Discount{order.couponCode ? ` (${order.couponCode})` : ""}</dt>
                <dd className="tabular-nums">-{formatPrice(order.discountAmount)}</dd>
              </div>
            )}
            {!tax && order.taxAmount > 0 && (
              <div className="flex justify-between"><dt>Tax</dt><dd className="tabular-nums">{formatPrice(order.taxAmount)}</dd></div>
            )}
            <div
              className="mt-1 flex items-center justify-between rounded-md px-3 py-2.5 text-[14px] font-semibold text-white"
              style={{ background: MAROON }}
            >
              <dt>Total</dt>
              <dd className="tabular-nums">{formatPrice(order.total)}</dd>
            </div>
            {paidOnline && (
              <div className="flex justify-between text-[11px]"><dt>Paid online</dt><dd className="tabular-nums">{formatPrice(order.amountPaid ?? 0)}</dd></div>
            )}
            <div className="pt-1 text-right">
              <Label>Amount in words</Label>
              <p className="font-semibold leading-[1.5]">{rupeesInWords(order.total)}</p>
            </div>
          </dl>
        </div>

        {/* Foot */}
        <div className="mt-10 flex items-end justify-between gap-8 border-t pt-5" style={{ borderColor: "#e6dccf" }}>
          <div className="max-w-[420px] text-[10.5px] leading-[1.6]">
            <p className="text-[13px] font-semibold" style={{ color: MAROON }}>Thank you for shopping with Dogri.</p>
            {seller.footerNote ? <p className="mt-1 whitespace-pre-line">{seller.footerNote}</p> : null}
          </div>
          <div className="text-right text-[10.5px]">
            <p className="font-semibold">For {seller.legalName || "DOGRI"}</p>
            {signatureUrl ? (
              // eslint-disable-next-line @next/next/no-img-element -- printed into the PDF as-is
              <img src={signatureUrl} alt="Signature" className="my-1.5 ml-auto max-h-12 max-w-[170px] object-contain" />
            ) : (
              <div className="h-6" />
            )}
            <p>Authorised signatory</p>
          </div>
        </div>
      </div>
    </div>
  );
});
