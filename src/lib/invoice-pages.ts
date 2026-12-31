export interface InvoiceBlock {
  top: number;
  bottom: number;
}

export interface InvoicePageSlice {
  top: number;
  bottom: number;
  repeatHead: boolean;
}

export interface InvoicePageInput {
  contentBottom: number;
  pageHeight: number;
  margin: number;
  head: InvoiceBlock | null;
  tableBottom: number;
  blocks: InvoiceBlock[];
}

export function invoicePages(input: InvoicePageInput): InvoicePageSlice[] {
  const { contentBottom, pageHeight, margin, head, tableBottom, blocks } = input;
  const pages: InvoicePageSlice[] = [];
  let top = 0;
  while (top < contentBottom) {
    const first = pages.length === 0;
    const repeatHead = !first && head !== null && top >= head.bottom && top < tableBottom - 1;
    const headHeight = repeatHead && head ? head.bottom - head.top : 0;
    const limit = top + pageHeight - margin - (first ? 0 : margin) - headHeight;
    if (contentBottom <= limit) {
      pages.push({ top, bottom: contentBottom, repeatHead });
      break;
    }
    const cut = blocks
      .filter((b) => b.top < limit && b.bottom > limit)
      .reduce((lowest, b) => Math.min(lowest, b.top), limit);
    const bottom = cut > top ? cut : limit;
    pages.push({ top, bottom, repeatHead });
    top = bottom;
  }
  return pages;
}
