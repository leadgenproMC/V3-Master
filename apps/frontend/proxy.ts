import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import {
  locales,
  defaultLocale,
} from "@/core/i18n/config";

import { createClient } from "@/lib/supabase/session";

// Rutas públicas: acceso sin autenticación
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

// Prefijos de rutas públicas (API y auth)
const PUBLIC_PATH_PREFIXES = [
  "/api/auth/",
];

function hasLocalePrefix(pathname: string): boolean {
  return locales.some((locale) =>
    pathname === `/${locale}` || pathname.startsWith(`/${locale}/`)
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

export async function proxy(
  request: NextRequest
) {

  const pathname =
    request.nextUrl.pathname;

  // Rutas de API: pasar sin restricciones (seguridad a nivel de endpoint)
  if (pathname === "/api" || pathname.startsWith("/api/")) {
    return NextResponse.next({
      request,
    });
  }

  // Rutas públicas: acceso sin autenticación
  const normalizedPath = stripLocale(pathname);
  const isPublicPath = PUBLIC_PATHS.includes(normalizedPath) ||
    PUBLIC_PATH_PREFIXES.some((p) => normalizedPath.startsWith(p));

  if (isPublicPath) {
    if (!hasLocalePrefix(pathname)) {
      return NextResponse.redirect(
        new URL(`/${defaultLocale}${pathname}`, request.url)
      );
    }
    return NextResponse.next({
      request,
    });
  }

  // Rutas privadas: verificar autenticación
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    // Redirigir a login preservando el locale
    const locale = locales.some((l) => pathname.startsWith(`/${l}/`))
      ? pathname.split("/")[1]
      : defaultLocale;

    const loginUrl = new URL(`/${locale}/login`, request.url);
    loginUrl.searchParams.set("redirect", pathname);

    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next({
    request,
  });
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico).*)",
  ],
};
