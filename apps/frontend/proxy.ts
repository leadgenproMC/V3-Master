import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { locales, defaultLocale } from "@/core/i18n/config";
import { createClient } from "@/lib/supabase/session";
const LOCALE_HEADER = "x-app-locale";
const PUBLIC_PATHS = [
  "/",
  "/login",
  "/registro",
  "/confirmacion",
  "/reset-password",
  "/recuperar-contrasena",
  "/api/auth/callback",
  "/api/auth/logout",
  "/api/auth/resend-confirmation",
  "/api/auth",
];
const PUBLIC_PATH_PREFIXES = ["/api/auth/"];
function getLocale(pathname: string): string {
  const firstSegment = pathname.split("/")[1];
  return locales.includes(firstSegment as (typeof locales)[number])
    ? firstSegment
    : defaultLocale;
}
function hasLocalePrefix(pathname: string): boolean {
  return locales.some(
    (locale) => pathname === `/${locale}` || pathname.startsWith(`/${locale}/`)
  );
}
function stripLocale(pathname: string): string {
  for (const locale of locales) {
    const prefix = `/${locale}/`;
    if (pathname === prefix || pathname.startsWith(prefix)) {
      return pathname.slice(locale.length + 1);
    }
    if (pathname === `/${locale}`) {
      return "/";
    }
  }
  return pathname;
}
function continueWithLocale(request: NextRequest, locale: string) {
  const requestHeaders = new Headers(request.headers);
  // Sobrescribe cualquier valor enviado por el cliente.
  requestHeaders.set(LOCALE_HEADER, locale);
  return NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });
}
export async function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  // Las rutas API mantienen su comportamiento actual.
  if (pathname === "/api" || pathname.startsWith("/api/")) {
    return NextResponse.next({ request });
  }
  const normalizedPath = stripLocale(pathname);
  const isPublicPath =
    PUBLIC_PATHS.includes(normalizedPath) ||
    PUBLIC_PATH_PREFIXES.some((prefix) => normalizedPath.startsWith(prefix));
  const locale = getLocale(pathname);
  if (isPublicPath) {
    if (!hasLocalePrefix(pathname)) {
      return NextResponse.redirect(
        new URL(`/${defaultLocale}${pathname}`, request.url)
      );
    }
    return continueWithLocale(request, locale);
  }
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    const loginUrl = new URL(`/${locale}/login`, request.url);
    loginUrl.searchParams.set("redirect", pathname);
    return NextResponse.redirect(loginUrl);
  }
  return continueWithLocale(request, locale);
}
export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
