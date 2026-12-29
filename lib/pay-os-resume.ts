import { matchesOrderCharge } from "./orders/mainflow.ts";
import { z } from "zod";
import { readOrderRings } from "./account-orders.ts";

const id = z.uuid();
const expiry = z.iso.datetime({ offset: true });
const money = z.int().positive();
export const payableOrderStage = z.enum(["DEPOSIT_P1", "FINAL_P3"]);
// Issued documents can still contain a historical full-payment transaction.
export const allNonePaymentStage = payableOrderStage.or(z.literal("FULL_PAYMENT"));
export const payOsCheckoutUrl = z.string().max(512).regex(/^https:\/\/pay\.payos\.vn\/web\/[A-Za-z0-9_-]+$/);
export const payOsQrPayload = z.string().max(768).regex(/^000201[\x20-\x7e]+6304[\da-f]{4}$/i);
export const payOsResumeCommand = z.strictObject({ orderId: id, paymentId: id, amount: money });
export const payOsResumeResult = z.object({ url: payOsCheckoutUrl, expiresAt: expiry });

const order = z.object({ statusCode: z.literal(200), data: z.object({
  id, status: z.string(), productTotal: money, pricingSnapshotId: id.optional(),
  currentQuote: z.object({ quoteId: id, status: z.literal("ACCEPTED"), currency: z.literal("VND") }).nullish(),
  nextPayment: z.object({ stage: payableOrderStage, amountDue: money, orderTotal: money.optional(), paidAmount: z.int().nonnegative().optional(), currency: z.literal("VND"), canPay: z.literal(true),
    expiresAt: expiry.optional(), pendingAttempt: z.object({ transactionId: id, expiresAt: expiry }).optional() }),
}) });
const transaction = z.object({ statusCode: z.literal(200), data: z.object({
  id, orderId: id, amount: money, currency: z.literal("VND"), paymentStage: payableOrderStage, status: z.literal("PENDING"),
  transactionType: z.literal("PAYMENT"), paymentMethod: z.literal("PAYOS"), provider: z.literal("PAYOS"), metadataJson: z.string().max(8192),
}) });
const storedLink = z.object({ checkoutUrl: payOsCheckoutUrl, qrCode: z.unknown().optional() });

function readQrFields(code: string, requireFinalChecksum = false) {
  const fields = new Map<string, string>();
  for (let offset = 0; offset < code.length;) {
    const header = code.slice(offset, offset + 4);
    if (!/^\d{4}$/.test(header)) return;
    const id = header.slice(0, 2);
    const length = Number(header.slice(2));
    const end = offset + 4 + length;
    if (end > code.length || fields.has(id) || (requireFinalChecksum && id === "63" && end !== code.length)) return;
    fields.set(id, code.slice(offset + 4, end));
    offset = end;
  }
  return fields;
}

function verifiedPayOsQr(value: unknown, amount: number) {
  const code = payOsQrPayload.safeParse(value).data;
  if (!code) return;
  const fields = readQrFields(code, true);
  if (!fields || fields.get("63")?.length !== 4) return;
  const due = fields.get("54");
  if (fields.get("53") !== "704" || !due || !/^\d+(?:\.0{1,2})?$/.test(due) || Number(due) !== amount) return;
  let crc = 0xffff;
  for (let index = 0; index < code.length - 4; index++) {
    crc ^= code.charCodeAt(index) << 8;
    for (let bit = 0; bit < 8; bit++) crc = ((crc << 1) ^ (crc & 0x8000 ? 0x1021 : 0)) & 0xffff;
  }
  if (crc === Number.parseInt(code.slice(-4), 16)) return { code, fields };
}

export function readPayOsQrCode(value: unknown, amount: number) {
  return verifiedPayOsQr(value, amount)?.code;
}

export function readPayOsTransfer(value: unknown, amount: number) {
  const verified = verifiedPayOsQr(value, amount);
  if (!verified) return;
  const { fields } = verified;
  const network = readQrFields(fields.get("38") ?? "");
  if (network?.get("00") !== "A000000727" || network.get("02") !== "QRIBFTTA") return;
  const account = readQrFields(network.get("01") ?? "");
  const bin = account?.get("00");
  const accountNumber = account?.get("01");
  if (!bin || !/^\d{6}$/.test(bin) || !accountNumber || !/^[A-Z0-9]{2,25}$/i.test(accountNumber)) return;
  const recipient = fields.get("59")?.trim();
  const memo = readQrFields(fields.get("62") ?? "")?.get("08");
  return {
    bin, accountNumber, memo: memo?.trim() ? memo : undefined,
    recipient: recipient && !/^(?:N\/?A|NONE|NULL|UNKNOWN|-+|\*+)$/i.test(recipient) ? recipient : undefined,
  };
}

export function readPayableOrder(payload: unknown, orderId: string) {
  const parsed = order.safeParse(payload).data?.data;
  if (!parsed || parsed.id !== orderId) return null;
  const { currentQuote, nextPayment, status } = parsed;
  const { pendingAttempt, stage, amountDue, expiresAt } = nextPayment;
  const rings = readOrderRings(payload);
  if (rings.length === 0 || rings.some(({ personalizationPackage }) => !personalizationPackage)) return null;
  const allNone = rings.every(({ personalizationPackage }) => personalizationPackage === "NONE");
  if (!matchesOrderCharge(status, parsed.productTotal, nextPayment) ||
      (expiresAt && Date.parse(expiresAt) <= Date.now()) || (!parsed.pricingSnapshotId && !currentQuote)) return null;
  return { pricingSnapshotId: parsed.pricingSnapshotId, quoteId: currentQuote?.quoteId, stage, amount: amountDue, pendingAttempt, allNone, expiresAt };
}

export function pendingPayOsOrder(payload: unknown, orderId: string, paymentId: string) {
  const current = readPayableOrder(payload, orderId);
  const attempt = current?.pendingAttempt;
  if (!current || !attempt || attempt.transactionId !== paymentId || Date.parse(attempt.expiresAt) <= Date.now()) return null;
  return { pricingSnapshotId: current.pricingSnapshotId, quoteId: current.quoteId, stage: current.stage, amount: current.amount, expiresAt: attempt.expiresAt, allNone: current.allNone };
}

export function readPendingPayOsCheckout(payload: unknown, orderId: string, paymentId: string, pending: NonNullable<ReturnType<typeof pendingPayOsOrder>>) {
  const payment = transaction.safeParse(payload).data?.data;
  if (!payment || payment.id !== paymentId || payment.orderId !== orderId || payment.paymentStage !== pending.stage || payment.amount !== pending.amount) return null;
  try {
    const stored = storedLink.safeParse(JSON.parse(payment.metadataJson)).data;
    if (!stored) return null;
    const qrCode = readPayOsQrCode(stored.qrCode, pending.amount);
    return { url: stored.checkoutUrl, expiresAt: pending.expiresAt, ...(qrCode && { qrCode }) };
  } catch {
    return null;
  }
}

export function readPendingPayOsLink(...args: Parameters<typeof readPendingPayOsCheckout>) {
  return readPendingPayOsCheckout(...args)?.url ?? null;
}

export function canResumePayOs(order: unknown, payment: unknown, orderId: string, paymentId: string, guest = false) {
  const pending = pendingPayOsOrder(order, orderId, paymentId);
  return Boolean(pending && (!guest || pending.allNone) && readPendingPayOsLink(payment, orderId, paymentId, pending));
}
