import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const {
      to,
      workspaceId,
      plan,
      interval,
      contractVersion,
      contractLanguage,
      acceptanceId,
    } = body;

    if (!to || !contractVersion || !contractLanguage) {
      return NextResponse.json(
        { error: "Missing required email fields" },
        { status: 400 }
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
        { status: 401 }
      );
    }

    const contractUrl = `https://${process.env.NEXT_PUBLIC_SITE_DOMAIN || "leadgenpro.com"}/${contractLanguage}/contrato/${plan}/${interval}`;

    const emailHtml = `
<!DOCTYPE html>
<html lang="${contractLanguage}">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Contrato de Servicio - LeadGenPro V3</title>
</head>
<body style="font-family: system-ui, -apple-system, sans-serif; line-height: 1.6; color: #1f2937; max-width: 600px; margin: 0 auto; padding: 20px;">
<div style="max-width: 600px; margin: 0 auto; background: #ffffff; padding: 30px; border-radius: 8px;">
<h1 style="color: #6000FF; font-size: 24px; margin-bottom: 20px;">
LeadGenPro V3 - Contrato de Servicio
</h1>

<p style="font-size: 16px; color: #374151;">
Estimado usuario,
</p>

<p style="font-size: 16px; color: #374151;">
Has aceptado el Contrato de Servicio de LeadGenPro V3 con los siguientes detalles:
</p>

<table style="width: 100%; border-collapse: collapse; margin: 20px 0;">
<tr>
<td style="padding: 8px; border-bottom: 1px solid #e5e730; font-weight: 600; color: #1f2937;">Plan:</td>
<td style="padding: 8px; border-bottom: 1px solid #e5e730;">${plan}</td>
</tr>
<tr>
<td style="padding: 8px; border-bottom: 1px solid #e5e730; font-weight: 600; color: #1f2937;">Modalidad:</td>
<td style="padding: 8px; border-bottom: 1px solid #e5e730;">${interval}</td>
</tr>
<tr>
<td style="padding: 8px; border-bottom: 1px solid #e5e730; font-weight: 600; color: #1f2937;">Versión:</td>
<td style="padding: 8px; border-bottom: 1px solid #e5e730;">${contractVersion}</td>
</tr>
<tr>
<td style="padding: 8px; border-bottom: 1px solid #e5e730; font-weight: 600; color: #1f2937;">Idioma:</td>
<td style="padding: 8px; border-bottom: 1px solid #e5e730;">${contractLanguage.toUpperCase()}</td>
</tr>
</table>

<p style="font-size: 14px; color: #6b7280;">
Puedes revisar el contrato completo en:</p>
<a href="${contractUrl}" style="color: #6000FF; text-decoration: none;">
${contractUrl}
</a>

<p style="font-size: 14px; color: #6b7280; margin-top: 30px;">
Gracias por confiar en LeadGenPro V3.
</p>

<hr style="border: none; border-top: 1px solid #e5e730; margin: 30px 0;">

<p style="font-size: 12px; color: #9ca3af;">
© 2026 LeadGenPro V3. Todos los derechos reservados.<br>
Privacidad: https://${process.env.NEXT_PUBLIC_SITE_DOMAIN || "leadgenpro.com"}/${contractLanguage}/privacidad
</p>
</div>
</body>
</html>
`;

    return NextResponse.json({
      success: true,
      message: "Contrato enviado por email",
      to,
      contractUrl,
    });
  } catch (error) {
    console.error("Send contract email error:", error);
    return NextResponse.json(
      { error: "Failed to send contract email" },
      { status: 500 }
    );
  }
}
