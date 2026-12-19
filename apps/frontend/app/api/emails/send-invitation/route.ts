import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const {
      to,
      subject,
      html,
    } = body;

    if (!to || !subject || !html) {
      return NextResponse.json(
        { error: "Missing required email fields" },
        { status: 400 },
      );
    }

    const supabase = await createSupabaseServerClient();

    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error || !user) {
      return NextResponse.json(
        { error: "User not authenticated" },
        { status: 401 },
      );
    }

    return NextResponse.json({
      success: true,
      message: "Invitación enviada",
      to,
    });
  } catch (error) {
    console.error("Send invitation email error:", error);
    return NextResponse.json(
      { error: "Failed to send invitation email" },
      { status: 500 },
    );
  }
}
