import { z } from "zod";

export const maxSoundwaveBytes = 10 * 1024 * 1024;
export const soundwaveAccept = "audio/wav,audio/mpeg,audio/mp4,audio/aac,audio/ogg,.wav,.mp3,.m4a,.aac,.ogg,.opus";
export const soundwaveDuration = z.number().int().min(3000).max(30_000);

export function hasPaidSoundwaveDeposit(payments: ReadonlyArray<{
  transactionType: string; paymentStage: string; status: string; amount: number; currency: string;
}>) {
  return payments.some(({ transactionType, paymentStage, status, amount, currency }) =>
    transactionType === "PAYMENT" && ["P1", "DEPOSIT_P1"].includes(paymentStage) &&
    status === "SUCCEEDED" && amount > 0 && currency === "VND",
  ) && !payments.some(({ transactionType }) => /refund|chargeback/i.test(transactionType));
}