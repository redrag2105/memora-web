import { PDFDocument } from "pdf-lib";

const maxPdfBytes = 2 * 1024 * 1024;

export function salesDocumentDownload(pdf: Uint8Array<ArrayBuffer>, orderId: string, transactionId?: string) {
  const filename = transactionId ? `receipt-${transactionId}.pdf` : `invoice-${orderId}.pdf`;
  return new Response(pdf, { headers: {
    "Cache-Control": "private, no-store",
    "Content-Type": "application/pdf",
    "Content-Disposition": `attachment; filename="${filename}"`,
    "Content-Length": String(pdf.length),
    "Cross-Origin-Resource-Policy": "same-origin",
    "X-Content-Type-Options": "nosniff",
  } });
}

export async function readSalesDocumentPdf(response: Response, signal: AbortSignal) {
  const mediaType = response.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase();
  if (response.status !== 200 || mediaType !== "application/pdf" ||
      Number(response.headers.get("Content-Length")) > maxPdfBytes || !response.body) {
    void response.body?.cancel().catch(() => undefined);
    throw new Error("Invalid document response");
  }

  const reader = response.body.getReader();
  function stopReading() {
    void reader.cancel().catch(() => undefined);
  }
  signal.addEventListener("abort", stopReading, { once: true });
  const chunks: Uint8Array[] = [];
  let length = 0;
  try {
    for (;;) {
      signal.throwIfAborted();
      const { value, done } = await reader.read();
      if (done) {
        signal.throwIfAborted();
        break;
      }
      length += value.byteLength;
      if (length > maxPdfBytes) throw new Error("Document exceeds size limit");
      chunks.push(value);
    }
  } catch (error) {
    stopReading();
    throw error;
  } finally {
    signal.removeEventListener("abort", stopReading);
    reader.releaseLock();
  }

  const bytes = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  const decoder = new TextDecoder();
  if (!/^%PDF-[12]\.\d[\r\n]/.test(decoder.decode(bytes.subarray(0, 10))) ||
      !/%%EOF[\t\n\f\r ]*$/.test(decoder.decode(bytes.subarray(-1024)))) {
    throw new Error("Invalid PDF markers");
  }
  const document = await PDFDocument.load(bytes, { updateMetadata: false, throwOnInvalidObject: true });
  if (document.getPageCount() === 0) throw new Error("PDF has no pages");
  signal.throwIfAborted();
  return bytes;
}
