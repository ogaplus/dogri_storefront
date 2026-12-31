"use client";

import { useEffect, useRef, useState } from "react";
import { Download } from "lucide-react";
import { InvoiceSheet } from "@/components/account/InvoiceSheet";
import { Loader, Spinner } from "@/components/ui/Loader";
import { ApiError, api } from "@/lib/account-api";
import { downloadInvoicePdf } from "@/lib/invoice-pdf";
import type { InvoiceData, OrderDetail } from "@/types/account";

const SHEET_WIDTH = 794;

/**
 * Loads one order's invoice, shows the A4 sheet scaled to the space available, and downloads it
 * as a real PDF file (no print dialog).
 */
export function InvoiceViewer({ orderNumber, compact = false }: { orderNumber: string; compact?: boolean }) {
  const [data, setData] = useState<InvoiceData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [scale, setScale] = useState(1);
  const [sheetHeight, setSheetHeight] = useState(0);
  const boxRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let alive = true;
    const path = `/api/account/orders/${encodeURIComponent(orderNumber)}`;
    Promise.all([
      api<InvoiceData>("GET", `${path}/invoice`),
      api<OrderDetail>("GET", path).catch(() => null),
    ])
      .then(([d, detail]) => {
        if (alive) setData({ ...d, order: { ...d.order, paymentLog: detail?.paymentLog ?? null } });
      })
      .catch((e) => alive && setError(e instanceof ApiError ? e.message : "Couldn't load the invoice."));
    return () => {
      alive = false;
    };
  }, [orderNumber]);

  useEffect(() => {
    const box = boxRef.current;
    const sheet = sheetRef.current;
    if (!box || !sheet) return;
    const measure = () => {
      setScale(Math.min(1, box.clientWidth / SHEET_WIDTH));
      setSheetHeight(sheet.offsetHeight);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(box);
    ro.observe(sheet);
    return () => ro.disconnect();
  }, [data]);

  const download = async () => {
    if (!sheetRef.current || !data) return;
    setBusy(true);
    setError(null);
    try {
      await downloadInvoicePdf(sheetRef.current, `Dogri-Invoice-${data.order.invoiceNumber || data.order.number}.pdf`);
    } catch {
      setError("Couldn't create the PDF. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  if (error && !data) return <p className="py-10 text-center text-[13px] text-terracotta">{error}</p>;
  if (!data) return <Loader label="Preparing invoice" className={compact ? "py-16" : "min-h-[45vh] py-16"} />;

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-[13px]">
          Invoice <span className="font-semibold">{data.order.invoiceNumber}</span> · Order {data.order.number}
        </p>
        <button
          type="button"
          onClick={() => void download()}
          disabled={busy}
          className="inline-flex h-10 items-center gap-2 rounded-full bg-[#ab3335] px-5 text-[13.5px] font-semibold text-white transition hover:bg-[#962a2c] disabled:opacity-70"
        >
          {busy ? <Spinner /> : <Download className="h-4 w-4" aria-hidden />}
          {busy ? "Preparing PDF" : "Download PDF"}
        </button>
      </div>
      {error && (
        <p className="mb-3 text-[12.5px] text-terracotta" role="alert">
          {error}
        </p>
      )}
      <div ref={boxRef} className="w-full">
        <div
          className="overflow-hidden rounded-md shadow-[0_10px_40px_-12px_rgba(46,36,34,0.25)] ring-1 ring-black/5"
          style={{ width: SHEET_WIDTH * scale, height: sheetHeight ? sheetHeight * scale : undefined, margin: "0 auto" }}
        >
          <div style={{ transform: `scale(${scale})`, transformOrigin: "top left", width: SHEET_WIDTH }}>
            <InvoiceSheet ref={sheetRef} data={data} />
          </div>
        </div>
      </div>
    </div>
  );
}
