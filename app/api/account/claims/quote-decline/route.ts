import { declineServiceQuote } from "../../../../../server/account/claim-quote-decline.ts";

export function GET(request: Request) {
  return declineServiceQuote(request, "account", false);
}

export function POST(request: Request) {
  return declineServiceQuote(request, "account", true);
}
