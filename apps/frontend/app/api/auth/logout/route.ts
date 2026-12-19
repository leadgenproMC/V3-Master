import { NextResponse } from "next/server";

import {
  createSupabaseServerClient,
} from "@/lib/supabase/server";

const NO_CACHE_HEADERS = {
  "Cache-Control":
    "no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0",
  "Pragma": "no-cache",
  "Expires": "0",
};

export async function POST(
  request: Request
) {
  try {
    const supabase =
      await createSupabaseServerClient();

    const {
      error,
    } = await supabase.auth.signOut();

    if (error) {
      return NextResponse.json(
        { ok: false, error: error.message },
        {
          status: 400,
          headers: NO_CACHE_HEADERS,
        }
      );
    }

    const locale =
      request.headers.get("accept-language") ?? "es";
    const loginUrl =
      new URL(`/${locale.startsWith("it") ? "it" : locale.startsWith("en") ? "en" : "es"}/login`, request.url);

    return NextResponse.redirect(loginUrl, {
      headers: NO_CACHE_HEADERS,
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "LOGOUT_FAILED" },
      {
        status: 500,
        headers: NO_CACHE_HEADERS,
      }
    );
  }
}
