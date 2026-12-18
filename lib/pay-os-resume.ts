import { z } from "zod";
import { readOrderRings } from "./account-orders.ts";

const id = z.uuid();
const expiry = z.iso.datetime({ offset: true });
const money = z.int().positive();
export const payableOrderStage = z.enum(["DEPOSIT_P1", "MILESTONE_P2", "FINAL_P3", "FULL_PAYMENT"]);
export const allNonePaymentStage = payableOrderStage.exclude(["MILESTONE_P2"]);
const expectedStatus = { DEPOSIT_P1: "AWAITING_P1", MILESTONE_P2: "AWAITING_P2", FINAL_P3: "READY_FOR_HANDOVER", FULL_PAYMENT: "READY_FOR_HANDOVER" };
export const payOsCheckoutUrl = z.string().max(512).regex(/^https:\/\/pay\.payos\.vn\/web\/[A-Za-z0-9_-]+$/);
export const payOsQrPayload = z.string().max(768).regex(/^000201[\x20-\x7e]+6304[\da-f]{4}$/i);
export const payOsResumeCommand = z.strictObject({ orderId: id, paymentId: id, amount: money });
export const payOsResumeResult = z.object({ url: payOsCheckoutUrl, expiresAt: expiry });

const order = z.object({ statusCode: z.literal(200), data: z.object({
  id, status: z.string(), currentQuote: z.object({ quoteId: id, quoteType: z.string(), status: z.string(), currency: z.literal("VND") }),
  nextPayment: z.object({ stage: payableOrderStage, amountDue: money, currency: z.literal("VND"), canPay: z.literal(true),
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
  if ((allNone && !allNonePaymentStage.safeParse(stage).success) || (!allNone && stage === "FULL_PAYMENT")) return null;
  const provisional = stage === "DEPOSIT_P1" && !allNone;
  const payToConfirm = !allNone && stage === "MILESTONE_P2" && currentQuote.status === "ISSUED";
  if ((expiresAt && Date.parse(expiresAt) <= Date.now()) || expectedStatus[stage] !== status ||
      currentQuote.quoteType !== (provisional ? "PROVISIONAL" : "FINAL") ||
      currentQuote.status !== (provisional || payToConfirm ? "ISSUED" : "ACCEPTED")) return null;
  return { quoteId: currentQuote.quoteId, stage, amount: amountDue, pendingAttempt, allNone, expiresAt };
}

export function pendingPayOsOrder(payload: unknown, orderId: string, paymentId: string) {
  const current = readPayableOrder(payload, orderId);
  const attempt = current?.pendingAttempt;
  if (!current || !attempt || attempt.transactionId !== paymentId || Date.parse(attempt.expiresAt) <= Date.now()) return null;
  return { quoteId: current.quoteId, stage: current.stage, amount: current.amount, expiresAt: attempt.expiresAt, allNone: current.allNone };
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
