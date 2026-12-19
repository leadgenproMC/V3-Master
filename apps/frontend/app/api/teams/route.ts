import {
  createSupabaseServerClient,
} from "@/lib/supabase/server";

import {
  getServerContext,
} from "@/core/context/server-context";

import {
  createTeam,
} from "@/core/tenant/services/tenant.service";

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
    const { name, description } = body;

    if (!name || typeof name !== "string" || name.trim().length === 0) {
      return Response.json(
        { error: "NAME_REQUIRED" },
        { status: 400 },
      );
    }

    // Obtener información del workspace y su organización
    const {
      data: workspace,
      error: workspaceError,
    } = await supabase
      .from("workspaces")
      .select("id, tenant_type, organization_id")
      .eq("id", context.workspaceId)
      .maybeSingle();

    if (workspaceError || !workspace) {
      return Response.json(
        { error: "WORKSPACE_NOT_FOUND" },
        { status: 404 },
      );
    }

    // Solo workspaces B2B (con organización) pueden crear equipos
    if (workspace.tenant_type !== "b2b" || !workspace.organization_id) {
      return Response.json(
        { error: "B2C_WORKSPACE_CANNOT_CREATE_TEAMS" },
        { status: 403 },
      );
    }

    // Verificar que el usuario tiene rol permitido en la organización
    const {
      data: member,
      error: memberError,
    } = await supabase
      .from("organization_members")
      .select("role")
      .eq("organization_id", workspace.organization_id)
      .eq("user_id", context.userId)
      .maybeSingle();

    if (memberError || !member) {
      return Response.json(
        { error: "NOT_ORGANIZATION_MEMBER" },
        { status: 403 },
      );
    }

    const allowedRoles = [
      "organization-owner",
      "organization-admin",
      "team-manager",
    ];

    if (!allowedRoles.includes(member.role)) {
      return Response.json(
        { error: "INSUFFICIENT_ORGANIZATION_ROLE" },
        { status: 403 },
      );
    }

    const {
      data: team,
      error: teamError,
    } = await createTeam({
      organizationId: workspace.organization_id,
      name: name.trim(),
      description: description?.trim() ?? null,
      createdBy: context.userId,
    });

    if (teamError) {
      return Response.json(
        { error: teamError.message },
        { status: 500 },
      );
    }

    return Response.json({
      ok: true,
      team,
    });
  } catch {
    return Response.json(
      { error: "TEAM_CREATION_FAILED" },
      { status: 500 },
    );
  }
}
