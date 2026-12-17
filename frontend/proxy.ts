import { NextResponse, type NextRequest } from "next/server";

// Quick gate for the admin UI: no refresh cookie → login page.
// The API still verifies every request, this only avoids flashing protected screens.
export function proxy(request: NextRequest) {
  const loggedIn = request.cookies.has("mk_refresh");
  const { pathname } = request.nextUrl;
  const isLogin = pathname === "/admin/login";

  if (!loggedIn && !isLogin) {
    const url = new URL("/admin/login", request.url);
    if (pathname !== "/admin") url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }
  if (loggedIn && isLogin) return NextResponse.redirect(new URL("/admin", request.url));
  return NextResponse.next();
}

export const config = { matcher: ["/admin", "/admin/:path*"] };
