/**
 * Turns the invoice sheet element into an A4 PDF file and downloads it. The sheet is drawn at 2×
 * for sharp print; a long invoice continues on extra pages.
 */
export async function downloadInvoicePdf(node: HTMLElement, fileName: string): Promise<void> {
  const [{ toPng }, { jsPDF }] = await Promise.all([import("html-to-image"), import("jspdf")]);
  const width = node.offsetWidth;
  const height = node.offsetHeight;
  const dataUrl = await toPng(node, {
    pixelRatio: 2,
    backgroundColor: "#ffffff",
    cacheBust: true,
    width,
    height,
    style: { transform: "none", margin: "0" },
  });

  const pdf = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait", compress: true });
  const pageW = pdf.internal.pageSize.getWidth();
  const pageH = pdf.internal.pageSize.getHeight();
  const imgH = (height * pageW) / width;
  let offset = 0;
  pdf.addImage(dataUrl, "PNG", 0, 0, pageW, imgH, undefined, "FAST");
  while (imgH - offset > pageH + 0.5) {
    offset += pageH;
    pdf.addPage();
    pdf.addImage(dataUrl, "PNG", 0, -offset, pageW, imgH, undefined, "FAST");
  }
  pdf.save(fileName);
}
