import { describe, expect, it } from "vitest";
import { invoicePages } from "@/lib/invoice-pages";

function sheet(rows: number, rowHeight = 30) {
  const head = { top: 220, bottom: 248 };
  const items = Array.from({ length: rows }, (_, i) => ({
    top: head.bottom + i * rowHeight,
    bottom: head.bottom + (i + 1) * rowHeight,
  }));
  const tableBottom = head.bottom + rows * rowHeight;
  const totals = { top: tableBottom + 12, bottom: tableBottom + 232 };
  const foot = { top: totals.bottom + 20, bottom: totals.bottom + 90 };
  const blocks = [...items, totals, foot];
  return { contentBottom: foot.bottom, pageHeight: 1123, margin: 28, head, tableBottom, blocks };
}

describe("invoicePages", () => {
  it("keeps ten items on one page", () => {
    expect(invoicePages(sheet(10))).toHaveLength(1);
    expect(invoicePages(sheet(10, 46))).toHaveLength(1);
  });

  it("never cuts through a row, the totals or the signature", () => {
    for (const rows of [20, 22, 27, 28, 40, 75]) {
      const input = sheet(rows);
      const pages = invoicePages(input);
      expect(pages.length).toBeGreaterThan(1);
      expect(pages.at(-1)?.bottom).toBe(input.contentBottom);
      pages.forEach((page, i) => {
        if (i > 0) expect(page.top).toBe(pages[i - 1].bottom);
        const cut = input.blocks.filter((b) => b.top < page.bottom && b.bottom > page.bottom);
        expect(cut).toEqual([]);
      });
    }
  });

  it("repeats the item heading only while items continue", () => {
    const pages = invoicePages(sheet(40));
    expect(pages[0].repeatHead).toBe(false);
    expect(pages[1].repeatHead).toBe(true);
    const totalsOnly = invoicePages(sheet(28));
    expect(totalsOnly[1].top).toBeGreaterThanOrEqual(sheet(28).tableBottom);
    expect(totalsOnly[1].repeatHead).toBe(false);
  });
});
