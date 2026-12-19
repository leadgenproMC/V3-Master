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
export async function GET(request: Request) {
  const url = new URL(request.url);
  const locale = url.pathname.split("/")[1] || "es";
  const code = url.searchParams.get("code");
  const flow = url.searchParams.get("flow");
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type");
  const supabase = await createSupabaseServerClient();
  // PKCE: solo se intercambia como recuperación cuando el flujo lo declara.
  if (code && flow === "recovery") {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(
        new URL(`/${locale}/reset-password`, request.url),
        { headers: NO_CACHE_HEADERS },
      );
    }
  }
  // Compatibilidad con enlaces existentes basados en token_hash.
  if (tokenHash && type === "signup") {
    const { error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type: "signup",
    });
    if (!error) {
      return NextResponse.redirect(
        new URL(`/${locale}/login?confirmado=1`, request.url),
        { headers: NO_CACHE_HEADERS },
      );
    }
  }
  if (tokenHash && type === "recovery") {
    const { error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type: "recovery",
    });
    if (!error) {
      return NextResponse.redirect(
        new URL(`/${locale}/reset-password`, request.url),
        { headers: NO_CACHE_HEADERS },
      );
    }
  }
  return NextResponse.redirect(
    new URL(`/${locale}/login?error=confirmacion-fallida`, request.url),
    { headers: NO_CACHE_HEADERS },
  );
}