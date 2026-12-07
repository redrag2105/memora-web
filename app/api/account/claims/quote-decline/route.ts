import { declineFirstServiceQuote } from "../../../../../server/account/claim-quote-decline.ts";

export function GET(request: Request) {
  return declineFirstServiceQuote(request, "account", false);
}

export function POST(request: Request) {
  return declineFirstServiceQuote(request, "account", true);
}
