import { NextResponse } from "next/server";

import {
  createSupabaseServerClient,
} from "@/lib/supabase/server";


export async function GET(
  request: Request
) {

  const { searchParams } =
    new URL(request.url);

  const code =
    searchParams.get("code");

  if (!code) {

    return NextResponse.redirect(
      new URL(
        "/es/login?error=missing_code",
        request.url
      )
    );

  }

  const supabase =
    await createSupabaseServerClient();

  const {
    error: exchangeError,
  } =
    await supabase.auth.exchangeCodeForSession(
      code
    );

  if (exchangeError) {

    console.error(
      "AUTH CALLBACK EXCHANGE ERROR:",
      exchangeError
    );

    return NextResponse.redirect(
      new URL(
        "/es/login?error=verification_failed",
        request.url
      )
    );

  }

  const {
    data: {
      user,
    },
  } =
    await supabase.auth.getUser();

  if (!user) {

    return NextResponse.redirect(
      new URL(
        "/es/login?error=user_missing",
        request.url
      )
    );

  }

  /*
   * La confirmación de email NO debe iniciar
   * automáticamente el flujo de aplicación.
   *
   * El usuario debe iniciar sesión explícitamente.
   *
   * El Workspace se crea posteriormente desde
   * /api/onboarding después del login.
   */

  console.log(
    "AUTH CALLBACK EMAIL CONFIRMED:",
    user.id
  );

  /*
   * Limpiar la sesión creada durante el callback.
   * La siguiente autenticación deberá producirse
   * mediante LoginForm.signInWithPassword().
   */

  await supabase.auth.signOut();

  return NextResponse.redirect(
    new URL(
      "/es/login?confirmed=true",
      request.url
    )
  );

}
