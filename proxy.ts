import { NextResponse, type NextRequest } from "next/server";
import { productionDestination } from "@/lib/storefront-mode";
import { getStorefrontMode } from "@/server/storefront-mode";

export function proxy(request: NextRequest) {
  const destination = productionDestination(request.nextUrl.pathname, getStorefrontMode());
  if (!destination) return NextResponse.next();

  return NextResponse.redirect(new URL(destination, request.url), {
    status: request.method === "GET" || request.method === "HEAD" ? 307 : 303,
    headers: { Location: destination, "Cache-Control": "private, no-store" },
  });
}

export const config = {
  matcher: ["/demo/:path*", "/design/:path*", "/product/:path*", "/cart", "/profile", "/order-status",
    "/orders/:path*", "/collection/:path*"],
};
