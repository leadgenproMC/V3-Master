import {
  createSupabaseServerClient,
} from "@/lib/supabase/server";

import {
  getServerContext,
} from "@/core/context/server-context";

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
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

    const { id } = await params;

    // Verificar que la invitación pertenece a este workspace y está pendiente
    const {
      data: invitation,
      error: fetchError,
    } = await supabase
      .from("workspace_invitations")
      .select("id, workspace_id, accepted_at, invited_by, email")
      .eq("id", id)
      .eq("workspace_id", context.workspaceId)
      .is("accepted_at", null)
      .maybeSingle();

    if (fetchError || !invitation) {
      return Response.json({ error: "INVITATION_NOT_FOUND" }, { status: 404 });
    }

    // Verificar permisos: solo el invitador o owner/admin del workspace puede revocar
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

    const isInviter = invitation.invited_by === context.userId;
    const isWorkspaceAdmin = ["owner", "admin"].includes(workspaceMember.role);

    if (!isInviter && !isWorkspaceAdmin) {
      return Response.json({ error: "INSUFFICIENT_PERMISSIONS_TO_REVOKE" }, { status: 403 });
    }

    const {
      error: deleteError,
    } = await supabase
      .from("workspace_invitations")
      .delete()
      .eq("id", id)
      .eq("workspace_id", context.workspaceId)
      .is("accepted_at", null);

    if (deleteError) {
      return Response.json({ error: deleteError.message }, { status: 500 });
    }

    return Response.json({ ok: true });
  } catch {
    return Response.json({ error: "INVITATION_REVOKE_FAILED" }, { status: 500 });
  }
}
