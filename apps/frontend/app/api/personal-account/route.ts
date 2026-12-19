import { NextResponse } from "next/server";

import {
  createSupabaseServerClient,
} from "@/lib/supabase/server";

import {
  getUser,
} from "@/core/auth/server/get-user";

export async function POST(
  request: Request,
) {
  const supabase =
    await createSupabaseServerClient();

  const user =
    await getUser();

  if (!user) {
    return NextResponse.json(
      { error: "UNAUTHENTICATED" },
      { status: 401 },
    );
  }

  const body =
    await request.json();

  const {
    displayName,
  } = body;

  const {
    data: existing,
  } = await supabase
    .from("personal_accounts")
    .select("id")
    .eq("user_id", user.id)
    .single();

  if (existing) {
    return NextResponse.json(
      { error: "PERSONAL_ACCOUNT_EXISTS" },
      { status: 409 },
    );
  }

  const {
    data: personalAccount,
    error,
  } = await supabase
    .from("personal_accounts")
    .insert({
      user_id: user.id,
      display_name: displayName ?? null,
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json(
      { error: error.message },
      { status: 400 },
    );
  }

  return NextResponse.json(
    {
      personalAccount,
      message: "Cuenta personal creada exitosamente",
    },
    { status: 201 },
  );
}
