import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/auth/session";

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (pathname === "/saas-admin/login") {
    return NextResponse.next();
  }

  const rawCookie = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  const token = rawCookie ? decodeURIComponent(rawCookie) : null;
  const session = token ? await verifySessionToken(token) : null;

  if (pathname.startsWith("/saas-admin")) {
    if (!session) {
      const loginUrl = new URL("/saas-admin/login", req.url);
      loginUrl.searchParams.set("next", pathname);
      return NextResponse.redirect(loginUrl);
    }
    if (session.systemRole !== "saas_admin") {
      return NextResponse.redirect(
        new URL("/app/dashboard?error=forbidden_admin_area", req.url)
      );
    }
    return NextResponse.next();
  }

  if (pathname.startsWith("/app")) {
    if (!session) {
      const loginUrl = new URL("/login", req.url);
      loginUrl.searchParams.set("next", pathname);
      return NextResponse.redirect(loginUrl);
    }
    if (session.systemRole === "saas_admin") {
      return NextResponse.redirect(new URL("/saas-admin/dashboard", req.url));
    }
    return NextResponse.next();
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/saas-admin/:path*", "/app/:path*"],
};
