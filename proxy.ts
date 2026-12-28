import { NextResponse, type NextRequest } from "next/server";
import { storefrontDestination } from "@/lib/storefront-routes";
import { isWebArDemoPath, isWebArDemoRequest, webArDemoHeaders } from "@/server/qa/webar-demo-config";

export function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname.replace(/\/+$/, "");
  if (path === "/order-status") {
    const orders = request.nextUrl.clone();
    orders.pathname = "/orders";
    return NextResponse.redirect(orders, 308);
  }
  if (path === "/demo/atelier-folio" || path === "/qa/custom-dossier" || path === "/qa/geometry" || path.startsWith("/qa/geometry/")) {
    return process.env.NODE_ENV === "development" ? NextResponse.next()
      : new NextResponse(null, { status: 404, headers: { "Cache-Control": "private, no-store" } });
  }
  if (isWebArDemoPath(request.nextUrl.pathname)) {
    return isWebArDemoRequest(request.headers)
      ? NextResponse.next({ headers: webArDemoHeaders })
      : new NextResponse(null, { status: 404, headers: webArDemoHeaders });
  }
  const destination = storefrontDestination(request.nextUrl.pathname);
  if (!destination) return NextResponse.next();

  return NextResponse.redirect(new URL(destination, request.url), {
    status: request.method === "GET" || request.method === "HEAD" ? 307 : 303,
    headers: { Location: destination, "Cache-Control": "private, no-store" },
  });
}

export const config = {
  matcher: ["/demo/:path*", "/qa/:path*", "/experts", "/design/:path*", "/product/:path*", "/cart", "/order-status", "/orders/:path*", "/collection/:path*"],
};
