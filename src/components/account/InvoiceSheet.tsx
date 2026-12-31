"use client";

import { forwardRef } from "react";
import { sizeLabel } from "@/lib/sizes";
import { COD_FEE_LABEL } from "@/lib/constants";
import { formatDate, formatPrice } from "@/lib/utils";
import type { AddressInput, InvoiceData, OrderPaymentEntry } from "@/types/account";

const INK = "#2a1c1b";
const MAROON = "#8a2a31";
const WINE = "#6e1e26";
const GOLD = "#d8b27a";
const BLUSH = "#fbf4f1";
const LINE = "#efe0db";
const RULE = "#dcc3bb";
const PAID = { color: "#2c6447", background: "#eef6f0" };
const DUE = { color: "#7a4e12", background: "#fcf5e8" };
const STRIP_HEIGHT = 16;
const MOTIF_STEP = 794 / 36;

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

const tidy = (value: string | null | undefined) =>
  String(value ?? "")
    .replace(/\s*,?\s*\n\s*/g, ", ")
    .replace(/[\s,]+$/, "")
    .trim();

function formatTax(amount: number): string {
  return `₹${amount.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function formatPayable(amount: number): string {
  const paise = Math.round(amount * 100);
  return paise % 100 === 0 ? formatPrice(paise / 100) : formatTax(paise / 100);
}

function titleCase(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function methodName(p: OrderPaymentEntry): string {
  if (p.method === "upi") return "UPI";
  if (p.method === "netbanking") return p.bank ? `Net banking, ${p.bank}` : "Net banking";
  if (p.method === "wallet") return p.wallet ? `${titleCase(p.wallet)} wallet` : "Wallet";
  if (p.method === "bank_transfer") return "Bank transfer";
  if (p.method === "card") {
    const name = [p.cardNetwork, "card"].filter(Boolean).join(" ");
    return `${titleCase(name)}${p.cardLast4 ? ` ending ${p.cardLast4}` : ""}`;
  }
  return "";
}

function paymentLabel(p: OrderPaymentEntry): string {
  if (p.method === "cod") return "Paid on delivery";
  const name = methodName(p);
  if (!name) return "Paid";
  return p.method === "bank_transfer" ? "Paid by bank transfer" : `Paid online via ${name}`;
}

const METHOD_SHORT: Record<string, string> = {
  upi: "UPI",
  card: "Card",
  netbanking: "Net banking",
  wallet: "Wallet",
  bank_transfer: "Bank transfer",
};

function phoneText(value: string): string {
  const m = value.replace(/[\s-]/g, "").match(/^(?:\+?91)?([6-9]\d{4})(\d{5})$/);
  return m ? `+91 ${m[1]} ${m[2]}` : value;
}

function Fact({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex gap-2">
      <dt className="w-[42px] shrink-0">{label}</dt>
      <dd className={`min-w-0 break-words ${strong ? "font-semibold" : ""}`}>{value}</dd>
    </div>
  );
}

function Party({
  name,
  lines,
  facts,
  note,
}: {
  name: string;
  lines: string[];
  facts: { label: string; value: string; strong?: boolean }[];
  note?: string;
}) {
  return (
    <>
      <p className="text-[12.5px] font-semibold leading-[1.35]">{name}</p>
      {lines.filter(Boolean).map((line) => (
        <p key={line}>{line}</p>
      ))}
      <dl className="mt-1">
        {facts
          .filter((f) => f.value)
          .map((f) => (
            <Fact key={f.label} {...f} />
          ))}
      </dl>
      {note ? <p>{note}</p> : null}
    </>
  );
}

function splitAtPincode(address: string): string[] {
  const m = address.match(/^(.+?),\s*([^,]*\b\d{3}\s?\d{3}\b.*)$/);
  return m ? [m[1], m[2]] : [address];
}

function addressLines(address: AddressInput): string[] {
  return [
    [tidy(address.line1), tidy(address.line2)].filter(Boolean).join(", "),
    `${[tidy(address.city), tidy(address.state)].filter(Boolean).join(", ")} ${address.pincode ?? ""}`.trim(),
  ];
}

function Card({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col overflow-hidden rounded-lg border bg-white" style={{ borderColor: RULE }}>
      <p
        className="border-b px-3.5 py-[5px] text-[9px] font-semibold uppercase leading-[1.5] tracking-[0.16em]"
        style={{ color: MAROON, background: BLUSH, borderColor: LINE }}
      >
        {label}
      </p>
      <div className="flex-1 px-3.5 py-2 leading-[1.45]">{children}</div>
    </div>
  );
}

function PrintStrip({ className }: { className: string }) {
  return (
    <svg
      className={className}
      width={794}
      height={STRIP_HEIGHT}
      viewBox={`0 0 794 ${STRIP_HEIGHT}`}
      data-invoice-strip
      aria-hidden
    >
      <rect width={794} height={STRIP_HEIGHT} fill={WINE} />
      <rect y={1.5} width={794} height={0.8} fill={GOLD} />
      <rect y={STRIP_HEIGHT - 2.3} width={794} height={0.8} fill={GOLD} />
      {Array.from({ length: 36 }, (_, i) => (
        <g key={i} transform={`translate(${(i + 0.5) * MOTIF_STEP} ${STRIP_HEIGHT / 2})`} fill={GOLD}>
          <path d="M0 -4.4C1.5 -2.8 1.5 -1.5 0 -0.7C-1.5 -1.5 -1.5 -2.8 0 -4.4Z" />
          <path d="M0 4.4C1.5 2.8 1.5 1.5 0 0.7C-1.5 1.5 -1.5 2.8 0 4.4Z" />
          <path d="M-5.4 0C-3.6 -1.6 -1.9 -1.5 -0.8 0C-1.9 1.5 -3.6 1.6 -5.4 0Z" />
          <path d="M5.4 0C3.6 -1.6 1.9 -1.5 0.8 0C1.9 1.5 3.6 1.6 5.4 0Z" />
          <circle cx={MOTIF_STEP / 2} cy={0} r={1.1} />
        </g>
      ))}
    </svg>
  );
}

function Status({ label, amount, tone }: { label: string; amount: number; tone: { color: string; background: string } }) {
  return (
    <div className="flex justify-between gap-4 px-3 py-1 text-[11.5px] font-semibold" style={tone}>
      <span>{label}</span>
      <span className="shrink-0 tabular-nums">{formatPrice(amount)}</span>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt>{label}</dt>
      <dd className="shrink-0 tabular-nums">{value}</dd>
    </div>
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

  const sellerAddress = tidy(seller.address);
  const sellerPlace = [tidy(seller.city), tidy(seller.state)]
    .filter((part) => part && !sellerAddress.toLowerCase().includes(part.toLowerCase()))
    .join(", ");

  const paid = order.amountPaid ?? 0;
  const payments = (order.paymentLog?.payments ?? []).filter((p) => Number(p.amount) > 0);
  const isCod = order.paymentMethod === "cod" || (!order.paymentMethod && paid <= 0);
  const shortMethods = [...new Set(payments.map((p) => METHOD_SHORT[p.method]).filter(Boolean))].join(", ");
  const paymentSummary = isCod
    ? "Cash on delivery"
    : paid > 0
      ? `Paid online${shortMethods ? ` (${shortMethods})` : ""}`
      : "Online";
  const paidRows =
    payments.length > 0
      ? payments.map((p) => ({ label: paymentLabel(p), amount: Number(p.amount) }))
      : paid > 0
        ? [{ label: isCod ? "Paid" : "Paid online", amount: paid }]
        : [];
  const dueOnDelivery = isCod && order.paymentStatus === "pending" ? Math.max(0, order.total - paid) : 0;

  const buyerGstin = { label: "GSTIN", value: order.gstin ?? "", strong: true };
  const supply = tax ? `Place of supply: ${tax.buyerState || order.shippingAddress.state}` : undefined;

  const sellerCard = (
    <Card label="Sold by">
      <Party
        name={seller.legalName || "DOGRI"}
        lines={[...splitAtPincode(sellerAddress), sellerPlace]}
        facts={[
          { label: "GSTIN", value: seller.gstin ?? "", strong: true },
          { label: "Phone", value: phoneText(seller.phone ?? "") },
          { label: "Email", value: seller.email ?? "" },
        ]}
      />
    </Card>
  );
  const detailsCard = (
    <Card label="Invoice details">
      <dl className="-my-0.5">
        {[
          ["Invoice no.", order.invoiceNumber ?? "—"],
          ["Invoice date", order.invoiceIssuedAt ? formatDate(order.invoiceIssuedAt) : "—"],
          ["Order no.", order.number],
          ["Order date", formatDate(order.createdAt)],
          ["Payment", paymentSummary],
        ].map(([k, v], i) => (
          <div
            key={k}
            className={`flex justify-between gap-3 py-[3px] ${i > 0 ? "border-t" : ""}`}
            style={{ borderColor: LINE }}
          >
            <dt className="shrink-0">{k}</dt>
            <dd className="text-right font-semibold">{v}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );

  return (
    <div
      ref={ref}
      className="invoice-sheet relative min-h-[1122px] w-[794px] bg-white text-[11px]"
      style={{ color: INK, fontFamily: "var(--font-sans, ui-sans-serif, system-ui, sans-serif)" }}
    >
      <PrintStrip className="block" />
      <div className="px-10 pb-10 pt-3.5">
        <div className="flex items-center justify-between gap-8">
          {/* eslint-disable-next-line @next/next/no-img-element -- captured for the PDF, must be a plain same-origin img */}
          <img src="/brand/dogri-logo-maroon.png" alt="Dogri" width={107} height={62} className="h-[62px] w-auto" />
          <div className="text-right">
            <p className="text-[27px] font-light uppercase leading-tight tracking-[0.14em]" style={{ color: WINE }}>
              {taxInvoice ? "Tax Invoice" : "Invoice"}
            </p>
            <p className="mt-0.5 text-[9px] font-semibold uppercase tracking-[0.2em]" style={{ color: MAROON }}>Original for recipient</p>
          </div>
        </div>

        {sameAddress ? (
          <div className="mt-3 grid grid-cols-[1.32fr_1.04fr_1fr] gap-2.5">
            {sellerCard}
            <Card label="Bill to / Ship to">
              <Party
                name={order.shippingAddress.name}
                lines={addressLines(order.shippingAddress)}
                facts={[buyerGstin, { label: "Phone", value: phoneText(order.shippingAddress.phone ?? "") }]}
                note={supply}
              />
            </Card>
            {detailsCard}
          </div>
        ) : (
          <div className="mt-3 grid grid-cols-2 gap-2.5">
            {sellerCard}
            {detailsCard}
            <Card label="Bill to">
              <Party
                name={billing.name}
                lines={addressLines(billing)}
                facts={[buyerGstin, { label: "Phone", value: phoneText(billing.phone ?? "") }]}
              />
            </Card>
            <Card label="Ship to">
              <Party
                name={order.shippingAddress.name}
                lines={addressLines(order.shippingAddress)}
                facts={[{ label: "Phone", value: phoneText(order.shippingAddress.phone ?? "") }]}
                note={supply}
              />
            </Card>
          </div>
        )}

        <div className="relative mt-4">
          <div className="absolute inset-x-0 top-0 h-[29px] rounded-t-md" style={{ background: MAROON }} aria-hidden />
          <div className="absolute inset-x-0 bottom-0 top-[29px] border-x border-b" style={{ borderColor: RULE }} aria-hidden />
          <table className="relative w-[714px] table-fixed border-collapse" data-invoice-table>
            <colgroup>
              {[36, tax ? 288 : 336, 94, 46, 84, ...(tax ? [48] : []), 118].map((width, i) => (
                <col key={i} style={{ width }} />
              ))}
            </colgroup>
            <thead>
              <tr className="h-[29px] text-left text-[9px] font-semibold uppercase tracking-[0.12em] text-white">
                <th className="px-1 text-center">#</th>
                <th className="pl-1.5 pr-3">Item</th>
                <th className="pr-3">Size</th>
                <th className="whitespace-nowrap pr-5 text-right">Qty</th>
                <th className="whitespace-nowrap pr-5 text-right">Price</th>
                {tax && <th className="whitespace-nowrap pr-5 text-right">GST</th>}
                <th className="whitespace-nowrap pr-3 text-right">Amount payable</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item, i) => {
                const line = tax?.lines.find((l) => l.lineNumber === i + 1);
                return (
                  <tr key={i} data-invoice-keep className="border-b align-top leading-[1.4]" style={{ borderColor: LINE }}>
                    <td className="px-1 py-[7px] text-center tabular-nums">{i + 1}</td>
                    <td className="py-[7px] pl-1.5 pr-3 font-semibold">{item.title}</td>
                    <td className="py-[7px] pr-3">{sizeLabel(item.size)}</td>
                    <td className="py-[7px] pr-5 text-right tabular-nums">{item.quantity}</td>
                    <td className="whitespace-nowrap py-[7px] pr-5 text-right tabular-nums">
                      {line ? formatTax(line.taxable / Math.max(1, item.quantity)) : formatPrice(item.unitPrice)}
                    </td>
                    {tax && (
                      <td className="whitespace-nowrap py-[7px] pr-5 text-right tabular-nums">
                        {line ? `${line.rate}%` : "—"}
                      </td>
                    )}
                    <td className="whitespace-nowrap py-[7px] pr-3 text-right font-semibold tabular-nums">{line ? formatPayable(line.taxable + line.tax) : formatPrice(item.lineTotal)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="mt-3 flex items-stretch justify-between gap-6" data-invoice-keep>
          <div className="flex min-w-0 flex-1 flex-col justify-between gap-3 pl-3 text-[10.5px]">
            <p className="max-w-[330px] whitespace-pre-line leading-[1.5]">{seller.footerNote}</p>
            <div>
              <p className="font-semibold">For {seller.legalName || "DOGRI"}</p>
              {signatureUrl ? (
                // eslint-disable-next-line @next/next/no-img-element -- printed into the PDF as-is
                <img src={signatureUrl} alt="Signature" className="my-1 max-h-11 max-w-[160px] object-contain" />
              ) : (
                <div className="h-8" />
              )}
              <p className="inline-block border-t pr-10 pt-1" style={{ borderColor: RULE }}>
                Authorised signatory
              </p>
            </div>
          </div>
          <div
            className="w-[326px] shrink-0 overflow-hidden rounded-md border leading-[1.5]"
            style={{ borderColor: RULE }}
          >
            <dl className="space-y-[3px] px-3 py-1.5">
              <Row
                label={tax && order.discountAmount > 0 ? "Subtotal before discount" : "Subtotal"}
                value={formatPrice(order.subtotal)}
              />
              {order.discountAmount > 0 && (
                <Row
                  label={`Discount${order.couponCode ? ` (${order.couponCode})` : ""}`}
                  value={`-${formatPrice(order.discountAmount)}`}
                />
              )}
              <Row label="Shipping" value={order.shippingAmount === 0 ? "Free" : formatPrice(order.shippingAmount)} />
              {order.giftWrap && (
                <Row
                  label={order.giftWrapDetail?.title || "Gift wrap"}
                  value={order.giftWrapAmount ? formatPrice(order.giftWrapAmount) : "Free"}
                />
              )}
              {(order.codFeeAmount ?? 0) > 0 && <Row label={COD_FEE_LABEL} value={formatPrice(order.codFeeAmount ?? 0)} />}
              {!tax && order.taxAmount > 0 && <Row label="Tax" value={formatPrice(order.taxAmount)} />}
              <div
                className="-mx-3 flex items-center justify-between px-3 py-1.5 text-[14px] font-semibold text-white"
                style={{ background: MAROON }}
              >
                <dt>Total{tax && tax.total > 0 && tax.included ? " (GST included)" : ""}</dt>
                <dd className="tabular-nums">{formatPrice(order.total)}</dd>
              </div>
              {tax && tax.total > 0 && (
                <>
                  <Row label="Taxable value" value={formatTax(tax.taxable)} />
                  {tax.intraState ? (
                    <>
                      <Row label="CGST" value={formatTax(tax.cgst)} />
                      <Row label="SGST" value={formatTax(tax.sgst)} />
                    </>
                  ) : (
                    <Row label="IGST" value={formatTax(tax.igst)} />
                  )}
                </>
              )}
              </dl>
            {paidRows.map((row, i) => (
              <Status key={i} label={row.label} amount={row.amount} tone={PAID} />
            ))}
            {dueOnDelivery > 0 && <Status label="To pay on delivery" amount={dueOnDelivery} tone={DUE} />}
            <p className="border-t px-3 py-1.5" style={{ borderColor: RULE }}>
              {rupeesInWords(order.total)}
            </p>
          </div>
        </div>
      </div>
      <PrintStrip className="absolute bottom-0 left-0 block" />
    </div>
  );
});
