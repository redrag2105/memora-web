import { declineUnpaidServiceQuote } from "../../../../../server/account/claim-quote-decline.ts";

export function GET(request: Request) {
  return declineUnpaidServiceQuote(request, "account", false);
}

export function POST(request: Request) {
  return declineUnpaidServiceQuote(request, "account", true);
}
