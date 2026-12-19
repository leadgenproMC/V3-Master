import { NextResponse } from "next/server";

import {
  createSupabaseServerClient,
} from "@/lib/supabase/server";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const GENERIC_MESSAGE =
  "Si el correo existe, recibirás un enlace para restablecer tu contraseña.";

export async function POST(
  req: Request
) {
  try {
    const body = await req.json();

    const email = body.email;
    const locale = body.locale && typeof body.locale === "string"
      ? body.locale
      : "es";

    if (!email || typeof email !== "string" || !EMAIL_REGEX.test(email)) {
      return NextResponse.json(
        { error: "Email inválido" },
        { status: 400 }
      );
    }

    const supabase =
      await createSupabaseServerClient();

    const origin = new URL(req.url).origin;
    const redirectTo = `${origin}/${locale}/api/auth/callback?flow=recovery`;

    await supabase.auth.resetPasswordForEmail(
      email,
      {
        redirectTo,
      }
    );

    return NextResponse.json(
      { message: GENERIC_MESSAGE },
      { status: 200 }
    );
  } catch {
    return NextResponse.json(
      { message: GENERIC_MESSAGE },
      { status: 200 }
    );
  }
}
