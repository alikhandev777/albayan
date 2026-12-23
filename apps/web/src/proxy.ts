import { NextResponse, type NextRequest } from "next/server";

const LOCALES = ["en", "ar"];

/** `/foo` -> `/en/foo`. Language is never guessed from the browser: Arabic is opt-in via the switcher once approved. */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (LOCALES.some((l) => pathname === `/${l}` || pathname.startsWith(`/${l}/`))) return NextResponse.next();
  const url = request.nextUrl.clone();
  url.pathname = `/en${pathname === "/" ? "" : pathname}`;
  return NextResponse.redirect(url, 308);
}

export const config = {
  // Skip Next internals, API routes and files with an extension (images, favicon, sitemap.xml, robots.txt).
  matcher: ["/((?!api|_next|.*\\..*).*)"],
};
