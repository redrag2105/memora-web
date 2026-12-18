import { randomUUID } from "node:crypto";
import type { CheckoutPhoneCommand, CheckoutPhoneResult } from "@/lib/catalog/checkout-phone";

type PhoneContext = Pick<CheckoutPhoneCommand, "phone" | "checkoutTicket">;
type PhoneResult = { body: CheckoutPhoneResult; status?: number };

// A future Gateway adapter supplies issuance and verification using the live checkout actor.
// The preview continuation is separate and never produces an order authorization.
interface CheckoutPhoneProvider {
  send(context: PhoneContext): PhoneResult | Promise<PhoneResult>;
  verify(command: Extract<CheckoutPhoneCommand, { action: "verify" }>): PhoneResult | Promise<PhoneResult>;
}

type PreviewChallenge = PhoneContext & {
  id: string; attempts: number; expiresAt: number; resendAt: number; verified: boolean;
  reviewed?: boolean; demoReference?: string;
};
const challenges = new Map<string, PreviewChallenge>();
const resendMs = 30_000;
const expiresMs = 5 * 60_000;
const code = "123456";

export function checkoutPhonePreviewEnabled() {
  return process.env.NODE_ENV === "development" && process.env.MEMORA_CHECKOUT_SMS_PREVIEW !== "0";
}

function failure(message: string, status: number, reset = false): PhoneResult {
  return { body: { state: "error", message, reset }, status };
}

function currentChallenge(command: PhoneContext & { challengeId: string }) {
  const challenge = challenges.get(command.checkoutTicket);
  return challenge?.id === command.challengeId && challenge.phone === command.phone && challenge.expiresAt > Date.now()
    ? challenge : undefined;
}

const previewProvider: CheckoutPhoneProvider = {
  send(context) {
    const now = Date.now();
    for (const [ticket, challenge] of challenges) {
      if (challenge.expiresAt <= now) challenges.delete(ticket);
    }
    const previous = challenges.get(context.checkoutTicket);
    if (previous?.phone === context.phone && previous.resendAt > now) {
      return failure("Wait before requesting another code.", 429);
    }
    if (!previous && challenges.size >= 512) return failure("Too many preview requests. Try again shortly.", 429);
    const challenge = { ...context, id: randomUUID(), attempts: 0, resendAt: now + resendMs, expiresAt: now + expiresMs, verified: false };
    challenges.set(context.checkoutTicket, challenge);
    return { body: { state: "challenge", challengeId: challenge.id, codeLength: code.length, expiresAt: challenge.expiresAt, resendAt: challenge.resendAt } };
  },
  verify(command) {
    const challenge = currentChallenge(command);
    if (!challenge) return failure("This code expired. Request a new one.", 410, true);
    if (challenge.attempts >= 5) return failure("Too many attempts. Request a new code.", 429, true);
    if (command.code !== code) {
      challenge.attempts += 1;
      return failure("That code is incorrect. Check the code and try again.", 400);
    }
    challenge.verified = true;
    return { body: { state: "verified", challengeId: challenge.id, expiresAt: challenge.expiresAt } };
  },
};

export function runCheckoutPhonePreview(command: CheckoutPhoneCommand) {
  if (!checkoutPhonePreviewEnabled()) return failure("Phone verification preview is unavailable.", 404);
  if (command.action === "send") return previewProvider.send(command);
  if (command.action === "verify") return previewProvider.verify(command);
  const challenge = currentChallenge(command);
  if (!challenge?.verified) return failure("Verify your phone number to continue.", 409, true);
  if (command.action === "continue") {
    challenge.reviewed = true;
    return { body: { state: "preview" } } satisfies PhoneResult;
  }
  if (!challenge.reviewed) return failure("Review the checkout before simulating payment.", 409);
  challenge.demoReference ??= `DEMO-${challenge.id.slice(0, 8).toUpperCase()}`;
  return { body: { state: "simulated", reference: challenge.demoReference } } satisfies PhoneResult;
}
