import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getServerContext } from "@/core/context/server-context";

/**
 * Endpoint para aceptar un contrato de servicio y enviar el contrato por email al usuario.
 *
 * Body:
 *   plan: string - Plan del contrato (free, pro, premium)
 *   interval: string - Intervalo de facturación (month, year)
 *   contractVersion: string - Versión del contrato
 *   contractLanguage: string - Idioma del contrato (es, en, it)
 *   accepted: boolean - Si el usuario acepta el contrato
 *
 * Envía el contrato por email al email del usuario autenticado.
 */
export async function POST(req: Request) {
  try {
    const context = await getServerContext();

    const body = await req.json();
    const {
      plan,
      interval,
      contractVersion,
      contractLanguage,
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

    // Obtener el usuario autenticado
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "User not authenticated" },
        { status: 401 }
      );
    }

    const userEmail = user.email;
    const userId = user.id;

    // Validar membresía del workspace
    const {
      data: member,
      error: memberError,
    } = await supabase
      .from("workspace_members")
      .select("workspace_id")
      .eq("user_id", userId)
      .eq("workspace_id", context.workspaceId)
      .single();

    if (memberError || !member) {
      return NextResponse.json(
        { error: "User is not a member of this workspace" },
        { status: 403 }
      );
    }

    // Insertar el registro de aceptación de contrato
    const {
      data: acceptance,
      error: insertError,
    } = await supabase
      .from("workspace_contract_acceptances")
      .insert({
        workspace_id: context.workspaceId,
        user_id: userId,
        plan,
        interval,
        contract_version: contractVersion,
        contract_language: contractLanguage,
        accepted: true,
        accepted_at: new Date().toISOString(),
      })
      .select()
      .single();

    if (insertError) {
      console.error("Contract acceptance insert error:", insertError);
      return NextResponse.json(
        { error: "Failed to record contract acceptance" },
        { status: 500 }
      );
    }

    // Intentar enviar el contrato por email al usuario
    let emailSent = false;
    let emailError = null;

    try {
      const emailResponse = await fetch("/api/emails/send-contract", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          to: userEmail,
          workspaceId: context.workspaceId,
          plan,
          interval,
          contractVersion,
          contractLanguage,
          acceptanceId: acceptance.id,
        }),
      });

      if (emailResponse.ok) {
        emailSent = true;
      } else {
        emailError = `Email service returned ${emailResponse.status}`;
      }
    } catch (err) {
      emailError = err instanceof Error ? err.message : "Unknown email error";
      console.error("Email sending error:", emailError);
    }

    // Actualizar el registro con el estado del email
    if (emailSent) {
      await supabase
        .from("workspace_contract_acceptances")
        .update({
          email_sent: true,
          email_sent_at: new Date().toISOString(),
        })
        .eq("id", acceptance.id);
    }

    return NextResponse.json({
      success: true,
      acceptanceId: acceptance.id,
      acceptedAt: acceptance.accepted_at,
      emailSent,
      emailError: emailSent ? undefined : emailError,
    });
  } catch (error) {
    console.error("Contract acceptance endpoint error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
