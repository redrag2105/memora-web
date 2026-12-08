import { finalQuoteAwaitingConfirmation, finalQuoteConfirmationInput } from "../../../../../lib/account-final-confirmation.ts";
import { readFinalQuoteWrite } from "../../../../../server/account/final-confirmation.ts";
import {
  guestFinalQuoteConfirmationEnabled, hasGuestConfirmationIdentity, loadGuestQuote, readGuestFinalConfirmation, reviewGuestFinalQuote,
} from "../../../../../server/guest/final-confirmation.ts";
import {
  GuestOrderUpstreamError, guestOrdersJson as json, guestOrdersRequest, guestOrdersUpstream, readGuestOrdersBody,
} from "../../../../../server/guest/orders-http.ts";

const missing = "This guest order or quote is unavailable.";
const stale = "The quote or its ring configuration changed. Review the current quote before confirming.";
const uncertain = "We could not confirm the outcome. Check the quote status before trying again.";
const unavailable = "Quote confirmation is temporarily unavailable.";
const verify = "Verify your email again to confirm the final quote.";

export async function POST(request: Request) {
  const config = guestOrdersRequest(request);
  if (!config || !guestFinalQuoteConfirmationEnabled()) return json({ error: unavailable }, 404);
  if (!config.sameOrigin || config.url.search) return json({ error: "This request could not be verified." }, 403);
  const { session, baseUrl, secret } = config;
  if (session?.kind !== "access" || !hasGuestConfirmationIdentity(session)) return json({ error: verify }, 401);
  const input = finalQuoteConfirmationInput.safeParse(await readGuestOrdersBody(request, 1024)).data;
  if (!input) return json({ error: "Review the current quote and approve the ring configuration." }, 400);

  const { orderId, quoteId, quoteVersion, snapshot, retryConfirmationId } = input;
  const auditPath = `/orders/${orderId}/final-confirmations`;
  const openUpstream = (timeout: number) =>
    guestOrdersUpstream(baseUrl, session, AbortSignal.any([request.signal, AbortSignal.timeout(timeout)]));
  const readCurrent = async (read: ReturnType<typeof openUpstream>) => {
    const quote = await loadGuestQuote(read, orderId, quoteId, quoteVersion, "confirmation");
    const current = quote && reviewGuestFinalQuote(orderId, quote, session, secret);
    return current?.review.snapshot === snapshot ? current : null;
  };

  let attempted = false;
  try {
    const read = openUpstream(12000);
    const current = await readCurrent(read);
    if (!current) return json({ error: stale }, 409);
    if (current.quote.status === "ACCEPTED") {
      const confirmation = await readGuestFinalConfirmation(read, orderId, current, session);
      if (!confirmation) return json({ error: uncertain }, 502);
      if (!retryConfirmationId) return json({ confirmation });
      if (confirmation.confirmationId !== retryConfirmationId) return json({ error: stale }, 409);
      if (confirmation.orderStatus !== finalQuoteAwaitingConfirmation) return json({ confirmation });
    } else if (retryConfirmationId) {
      return json({ error: stale }, 409);
    }
    attempted = true;
    const confirmation = readFinalQuoteWrite(await read(auditPath, { quoteId }), orderId, quoteId, current.items);
    if (confirmation && (!retryConfirmationId || confirmation.confirmationId === retryConfirmationId)) return json({ confirmation });
    throw new GuestOrderUpstreamError(502);
  } catch (error) {
    const status = error instanceof GuestOrderUpstreamError ? error.status : 502;
    if (attempted && ![401, 403, 404, 429].includes(status) && !request.signal.aborted) {
      try {
        const readBack = openUpstream(6000);
        const current = await readCurrent(readBack);
        const confirmation = current && await readGuestFinalConfirmation(readBack, orderId, current, session);
        if (confirmation && (!retryConfirmationId || confirmation.confirmationId === retryConfirmationId)) return json({ confirmation });
      } catch {
        return json({ error: uncertain }, 502);
      }
    }
    if (status === 401) return json({ error: verify }, 401);
    if (status === 403 || status === 404) return json({ error: missing }, 404);
    if (status === 429) return json({ error: "Too many attempts. Wait a moment, then check the quote status." }, 429);
    if ([400, 409, 422].includes(status)) return json({ error: stale }, 409);
    return json({ error: attempted ? uncertain : unavailable }, 502);
  }
}
