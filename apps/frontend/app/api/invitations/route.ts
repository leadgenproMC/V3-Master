import {
  createSupabaseServerClient,
} from "@/lib/supabase/server";

import {
  getServerContext,
} from "@/core/context/server-context";

const INVITATION_EXPIRY_HOURS = 7 * 24; // 7 días

export async function POST(request: Request) {
  try {
    const context = await getServerContext();
    const supabase = await createSupabaseServerClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return Response.json({ error: "UNAUTHENTICATED" }, { status: 401 });
    }

    const body = await request.json();
    const { email, role } = body;

    // Validar email
    if (!email || typeof email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return Response.json({ error: "EMAIL_REQUIRED" }, { status: 400 });
    }

    // Validar rol: solo se acepta member para invitaciones nuevas
    const allowedRoles = ["member"];
    if (!role || !allowedRoles.includes(role)) {
      return Response.json({ error: "INVALID_ROLE" }, { status: 400 });
    }

    // Verificar permisos: owner o admin del workspace, u organization-owner/organization-admin de la organización
    const {
      data: workspaceMember,
      error: wmError,
    } = await supabase
      .from("workspace_members")
      .select("role")
      .eq("workspace_id", context.workspaceId)
      .eq("user_id", context.userId)
      .maybeSingle();

    if (wmError || !workspaceMember) {
      return Response.json({ error: "WORKSPACE_MEMBER_NOT_FOUND" }, { status: 403 });
    }

    const workspaceRoles = ["owner", "admin"];
    const isWorkspaceAdmin = workspaceRoles.includes(workspaceMember.role);

    let isOrganizationAdmin = false;
    if (workspaceMember.role === "owner" || workspaceMember.role === "admin") {
      // Obtener organización del workspace
      const { data: workspace } = await supabase
        .from("workspaces")
        .select("organization_id")
        .eq("id", context.workspaceId)
        .maybeSingle();

      if (workspace?.organization_id) {
        const { data: orgMember } = await supabase
          .from("organization_members")
          .select("role")
          .eq("organization_id", workspace.organization_id)
          .eq("user_id", context.userId)
          .maybeSingle();

        if (orgMember && ["organization-owner", "organization-admin"].includes(orgMember.role)) {
          isOrganizationAdmin = true;
        }
      }
    }

    if (!isWorkspaceAdmin && !isOrganizationAdmin) {
      return Response.json({ error: "INSUFFICIENT_PERMISSIONS_TO_INVITE" }, { status: 403 });
    }

    // Verificar no existe invitación pendiente para este email en este workspace
    const {
      data: existingInvitation,
      error: existingError,
    } = await supabase
      .from("workspace_invitations")
      .select("id, accepted_at, expires_at")
      .eq("workspace_id", context.workspaceId)
      .eq("email", email.toLowerCase())
      .is("accepted_at", null)
      .maybeSingle();

    if (existingError) {
      return Response.json({ error: existingError.message }, { status: 500 });
    }

    if (existingInvitation) {
      // Verificar si no ha expirado
      if (existingInvitation.expires_at && new Date(existingInvitation.expires_at) > new Date()) {
        return Response.json({ error: "INVITATION_ALREADY_PENDING" }, { status: 409 });
      }
      // Si expiró, se puede crear una nueva (se actualizará abajo)
    }

    // Generar token seguro
    const token = crypto.randomUUID();

    // Calcular expiración
    const expiresAt = new Date(Date.now() + INVITATION_EXPIRY_HOURS * 60 * 60 * 1000).toISOString();

    // Si existe invitación expirada, actualizarla; si no, crear nueva
    let invitation;
    if (existingInvitation) {
      const { data: updated, error: updateError } = await supabase
        .from("workspace_invitations")
        .update({
          token,
          expires_at: expiresAt,
          accepted_at: null,
          invited_by: context.userId,
          role,
          updated_at: new Date().toISOString(),
        })
        .eq("id", existingInvitation.id)
        .select()
        .single();

      if (updateError) {
        return Response.json({ error: updateError.message }, { status: 500 });
      }
      invitation = updated;
    } else {
      const { data: created, error: createError } = await supabase
        .from("workspace_invitations")
        .insert({
          workspace_id: context.workspaceId,
          email: email.toLowerCase(),
          role,
          token,
          invited_by: context.userId,
          expires_at: expiresAt,
          accepted_at: null,
        })
        .select()
        .single();

      if (createError) {
        return Response.json({ error: createError.message }, { status: 500 });
      }
      invitation = created;
    }

    // Enviar email de invitación
    let emailSent = false;
    let emailError = null;

    try {
      const acceptUrl = `${process.env.NEXT_PUBLIC_SITE_URL || process.env.NEXT_PUBLIC_SITE_DOMAIN || "http://localhost:3002"}/${"es"}/invitations/accept/${token}`;

      const emailResponse = await fetch("/api/emails/send-invitation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          to: email,
          workspaceId: context.workspaceId,
          token,
          acceptUrl,
          invitedByEmail: user.email,
          role,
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

    return Response.json({
      ok: true,
      invitation: {
        id: invitation.id,
        email: invitation.email,
        role: invitation.role,
        expiresAt: invitation.expires_at,
        emailSent,
        emailError: emailSent ? undefined : emailError,
      },
    });
  } catch {
    return Response.json({ error: "INVITATION_CREATION_FAILED" }, { status: 500 });
  }
}

export async function GET() {
  try {
    const context = await getServerContext();
    const supabase = await createSupabaseServerClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return Response.json({ error: "UNAUTHENTICATED" }, { status: 401 });
    }

    const {
      data: invitations,
      error,
    } = await supabase
      .from("workspace_invitations")
      .select("id, email, role, token, expires_at, accepted_at, created_at, invited_by")
      .eq("workspace_id", context.workspaceId)
      .is("accepted_at", null)
      .order("created_at", { ascending: false });

    if (error) {
      return Response.json({ error: error.message }, { status: 500 });
    }

    return Response.json({
      invitations: invitations ?? [],
    });
  } catch {
    return Response.json({ error: "INVITATIONS_FETCH_FAILED" }, { status: 500 });
  }
}
