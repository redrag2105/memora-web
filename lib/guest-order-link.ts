import { z } from "zod";

export const guestOrderLinkPath = "/api/account/guest-orders/link";
const email = z.email().max(320);
const review = z.string().regex(/^[a-f0-9]{64}$/);
export const guestLinkRequest = z.strictObject({ review, confirm: z.literal(true) });
export const guestLinkView = z.discriminatedUnion("state", [
  z.object({ state: z.literal("review"), review, accountEmail: email, guestEmail: email }),
  z.object({ state: z.literal("linked") }),
]);
