import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getServerContext } from "@/core/context/server-context";

export async function POST(req: Request) {
  try {
    const context = await getServerContext();

    const body = await req.json();
    const {
      plan,
      interval,
      contractVersion,
      contractLanguage,
      transactionId,
      accepted,
    } = body;

    if (!accepted) {
      return NextResponse.json(
        { error: "Contract acceptance is required" },
        { status: 400 }
      );
    }

    if (!plan || !interval || !contractVersion || !contractLanguage) {
      return NextResponse.json(
        { error: "Missing required contract fields" },
        { status: 400 }
      );
    }

    const supabase = await createSupabaseServerClient();

    const { data, error } = await supabase
      .from("workspace_contract_acceptances")
      .insert({
        workspace_id: context.workspaceId,
        user_id: context.userId,
        plan,
        interval,
        contract_version: contractVersion,
        contract_language: contractLanguage,
        transaction_id: transactionId || null,
        accepted_at: new Date().toISOString(),
        accepted: true,
      })
      .select()
      .single();

    if (error) {
      console.error("Contract acceptance error:", error);
      return NextResponse.json(
        { error: "Failed to record contract acceptance" },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      acceptanceId: data.id,
      acceptedAt: data.accepted_at,
    });
  } catch (error) {
    console.error("Contract acceptance endpoint error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
