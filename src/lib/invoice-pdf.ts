import { invoicePages, type InvoiceBlock } from "@/lib/invoice-pages";

const PIXEL_RATIO = 2;
const PAGE_MARGIN = 30;

/**
 * Turns the invoice sheet element into an A4 PDF file and downloads it. The sheet is drawn at 2×
 * for sharp print; a long invoice continues on extra pages, always between two rows, with the
 * item heading repeated.
 */
export async function downloadInvoicePdf(node: HTMLElement, fileName: string): Promise<void> {
  const [{ toCanvas }, { jsPDF }] = await Promise.all([import("html-to-image"), import("jspdf")]);
  const width = node.offsetWidth;
  const height = node.offsetHeight;
  const sheet = node.getBoundingClientRect();
  const shown = sheet.width / width || 1;
  const blockOf = (el: Element): InvoiceBlock => {
    const r = el.getBoundingClientRect();
    return { top: (r.top - sheet.top) / shown, bottom: (r.bottom - sheet.top) / shown };
  };
  const table = node.querySelector("[data-invoice-table]");
  const strip = node.querySelector("[data-invoice-strip]");
  const thead = table?.querySelector("thead");
  const blocks = Array.from(node.querySelectorAll("[data-invoice-keep]")).map(blockOf);

  const full = await toCanvas(node, {
    pixelRatio: PIXEL_RATIO,
    backgroundColor: "#ffffff",
    cacheBust: true,
    width,
    height,
    style: { transform: "none", margin: "0" },
  });

  const pdf = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait", compress: true });
  const pageW = pdf.internal.pageSize.getWidth();
  const pageH = pdf.internal.pageSize.getHeight();
  const pageHeight = Math.floor((width * pageH) / pageW);
  const head = thead ? blockOf(thead) : null;
  const pages = invoicePages({
    contentBottom: Math.max(...blocks.map((b) => b.bottom), 0) || height,
    pageHeight,
    margin: PAGE_MARGIN,
    head,
    tableBottom: table ? blockOf(table).bottom : 0,
    blocks,
  });

  const scale = full.width / width;
  const band = strip ? blockOf(strip) : null;
  pages.forEach((slice, i) => {
    const canvas = document.createElement("canvas");
    canvas.width = full.width;
    canvas.height = Math.round(pageHeight * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("canvas_unavailable");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    let y = 0;
    const paste = (top: number, bottom: number) => {
      const from = Math.round(top * scale);
      const size = Math.round(bottom * scale) - from;
      if (size <= 0) return;
      ctx.drawImage(full, 0, from, full.width, size, 0, Math.round(y), full.width, size);
      y += size;
    };
    if (band) {
      y = canvas.height - (band.bottom - band.top) * scale;
      paste(band.top, band.bottom);
      y = 0;
      if (i > 0) paste(band.top, band.bottom);
    }
    y = i === 0 ? 0 : PAGE_MARGIN * scale;
    if (slice.repeatHead && head) paste(head.top, head.bottom);
    paste(slice.top, slice.bottom);
    if (i > 0) pdf.addPage();
    pdf.addImage(canvas.toDataURL("image/png"), "PNG", 0, 0, pageW, pageH, undefined, "FAST");
    if (pages.length > 1) {
      pdf.setFontSize(8);
      pdf.text(`Page ${i + 1} of ${pages.length}`, pageW - 10.6, pageH - 5.6, { align: "right" });
    }
  });
  pdf.save(fileName);
}
