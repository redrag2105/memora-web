import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

function parseJwt(token: string) {
  try {
    const base64Url = token.split(".")[1];
    if (!base64Url) return null;
    const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split("")
        .map((c) => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2))
        .join(""),
    );
    return JSON.parse(jsonPayload);
  } catch (e) {
    console.log("Failed to parse JWT:", e);
    return null;
  }
}

export function proxy(request: NextRequest) {
  const { searchParams, pathname } = request.nextUrl;
  const tokenUrlParam = searchParams.get("token");

  let response = NextResponse.next();

  // 1. Intercept URL token from Google OAuth
  if (tokenUrlParam) {
    const url = request.nextUrl.clone();
    url.searchParams.delete("token");

    response = NextResponse.redirect(url);
    response.cookies.set("accessToken", tokenUrlParam, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
    });
    return response;
  }

  const tokenCookie =
    request.cookies.get("accessToken") || request.cookies.get("access_token");
  const tokenValue = tokenCookie?.value;
  const hasToken = !!tokenValue;

  let userRoles: string[] = [];
  if (tokenValue) {
    const payload = parseJwt(tokenValue);
    if (payload) {
      const roles = payload.role || payload.roles || [];
      userRoles = Array.isArray(roles) ? roles : [roles];
    }
  }

  // 2. Prevent logged-in users from seeing the login page
  const authRoutes = ["/login", "/register"];
  if (hasToken && authRoutes.some((route) => pathname.startsWith(route))) {
    const homeUrl = request.nextUrl.clone();
    homeUrl.pathname = "/"; // or "/dashboard"
    return NextResponse.redirect(homeUrl);
  }

  // 3. Strict route protection for unauthenticated users (Guests can only access public routes)
  const publicRoutes = [
    "/",
    "/shop",
    "/about",
  ];
  const isPublicRoute =
    publicRoutes.includes(pathname) ||
    pathname.startsWith("/shop") ||
    pathname.startsWith("/about");

  if (!hasToken && !isPublicRoute) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.searchParams.set("callbackUrl", pathname);
    return NextResponse.redirect(loginUrl);
  }

  // 4. Role-based Route Protection
  const roleProtectedRoutes = [
    { path: "/admin", allowedRoles: ["SUPER_ADMIN"] },
    { path: "/manager", allowedRoles: ["STORE_MANAGER", "SUPER_ADMIN"] },
    { path: "/staff", allowedRoles: ["IOT_TECH", "SHIPPER", "SUPER_ADMIN"] },
  ];

  if (hasToken) {
    const matchedRoute = roleProtectedRoutes.find((route) =>
      pathname.startsWith(route.path),
    );

    if (matchedRoute) {
      const hasAccess = userRoles.some(
        (role) =>
          matchedRoute.allowedRoles.includes(role) || role === "SUPER_ADMIN",
      );

      if (!hasAccess) {
        const homeUrl = request.nextUrl.clone();
        homeUrl.pathname = "/"; // Redirect unauthorized attempts back to home
        return NextResponse.redirect(homeUrl);
      }
    }
  }

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)"],
};
