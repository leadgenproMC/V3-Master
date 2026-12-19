import { NextResponse } from "next/server";

import {
  createSupabaseServerClient,
} from "@/lib/supabase/server";

export async function POST(
  request: Request
) {

  const supabase =
    await createSupabaseServerClient();

  const {
    email,
  } =
    await request.json();

  if (!email || !email.includes("@")) {

    return NextResponse.json(
      {
        error: "Email inválido",
      },
      {
        status: 400,
      }
    );

  }

  const {
    error,
  } =
    await supabase.auth.resend(
      {
        type: "signup",
        email,
      }
    );

  if (error) {

    return NextResponse.json(
      {
        error: "No se pudo reenviar el email de confirmación.",
      },
      {
        status: 400,
      }
    );
  }

  return NextResponse.json(
    {
      message: "Email de confirmación reenviado",
    },
    {
      status: 200,
    }
  );

}
