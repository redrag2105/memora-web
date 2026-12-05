export type PaymentDocument = {
  title: string;
  reference: string;
  amount: number;
  issuedAt: string;
  quoteVersion?: number;
  paymentMethod?: "PayOS";
};

const money = new Intl.NumberFormat("en-US");
const date = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh" });

export async function createPaymentPdf(orderNumber: string, entry: PaymentDocument) {
  const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib");
  const pdf = await PDFDocument.create();
  pdf.setTitle(`${entry.title} - ${orderNumber}`);
  pdf.setCreator("Memora");
  pdf.setCreationDate(new Date(entry.issuedAt));
  pdf.setModificationDate(new Date(entry.issuedAt));

  const serif = await pdf.embedFont(StandardFonts.TimesRoman);
  const sans = await pdf.embedFont(StandardFonts.Helvetica);
  const page = pdf.addPage([595.28, 841.89]);
  const ink = rgb(0.09, 0.19, 0.24);
  const muted = rgb(0.31, 0.39, 0.43);
  const accent = rgb(0.62, 0.48, 0.25);
  const margin = 48;
  const right = page.getWidth() - margin;
  const amount = `${money.format(entry.amount)} VND`;
  page.drawText("MEMORA", { x: margin, y: 774, font: serif, size: 20, color: accent });
  page.drawText(entry.title, { x: margin, y: 720, font: serif, size: 31, color: ink });
  page.drawLine({ start: { x: margin, y: 699 }, end: { x: right, y: 699 }, color: accent, thickness: 0.65 });

  const fields = [
    ["Order", orderNumber],
    ["Reference", entry.reference],
    ["Issued in Ho Chi Minh City", date.format(new Date(entry.issuedAt))],
    ...(entry.quoteVersion ? [["Final quote", `Version ${entry.quoteVersion}`]] : []),
    ...(entry.paymentMethod ? [["Payment method", entry.paymentMethod]] : []),
  ];
  let y = 668;
  for (const [label, value] of fields) {
    page.drawText(label, { x: margin, y, font: sans, size: 10, color: muted });
    page.drawText(value, { x: margin, y: y - 18, font: sans, size: 12, color: ink, maxWidth: right - margin });
    y -= 51;
  }
  page.drawLine({ start: { x: margin, y: y + 15 }, end: { x: right, y: y + 15 }, color: accent, thickness: 0.65 });
  page.drawText(entry.paymentMethod ? "Amount received" : "Confirmed order total", { x: margin, y: y - 8, font: sans, size: 11, color: ink });
  page.drawText(amount, { x: right - serif.widthOfTextAtSize(amount, 19), y: y - 11, size: 19, font: serif, color: ink });
  page.drawText("Generated from local preview data. For reference only.", { x: margin, y: 64, size: 10, font: sans, color: muted });
  return pdf.save();
}
