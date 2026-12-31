import {
  createSupabaseServerClient,
} from "@/lib/supabase/server";

import type { ServerSupabaseClient } from "@/lib/supabase/server";

import {
  mapProspectWorkspaceCreation,
} from "@/features/prospect-workspace/mappers/prospect-workspace.mapper";

async function validateWorkspaceMembership(
  supabase: ServerSupabaseClient,
  workspaceId: string,
  userId: string,
): Promise<void> {
  const {
    data: member,
    error: memberError,
  } = await supabase
    .from("workspace_members")
    .select("workspace_id")
    .eq("user_id", userId)
    .eq("workspace_id", workspaceId)
    .single();

  if (memberError || !member) {
    throw new Error(
      "WORKSPACE_ACCESS_DENIED",
    );
  }
}

export async function createProspectWorkspace(
  workspaceId: string,
  leadId: string,
  userId: string,
) {
  const supabase = await createSupabaseServerClient();
  await validateWorkspaceMembership(supabase, workspaceId, userId);

  const {
    data: lead,
    error: leadError,
  } = await supabase
    .from("prospect_leads")
    .select("id, workspace_id")
    .eq("id", leadId)
    .eq("workspace_id", workspaceId)
    .maybeSingle();

  if (leadError || !lead) {
    throw new Error("LEAD_NOT_FOUND");
  }

  const {
    data: existing,
    error: existingError,
  } = await supabase
    .from("lead_workspaces")
    .select("workspace_id,lead_id,status,created_at")
    .eq("workspace_id", workspaceId)
    .eq("lead_id", leadId)
    .maybeSingle();
  if (existingError) {
    throw existingError;
  }
  if (existing) {
    return mapProspectWorkspaceCreation(existing);
  }
  const {
    data,
    error,
  } = await supabase
    .from("lead_workspaces")
    .insert({
      workspace_id: workspaceId,
      lead_id: leadId,
      status: "active",
    })
    .select("workspace_id,lead_id,status,created_at")
    .single();
  if (!error && data) {
    return mapProspectWorkspaceCreation(data);
  }
  // Otra petición pudo insertar la misma relación simultáneamente, o el
  // SELECT posterior al INSERT pudo no devolver filas (RLS, PostgREST, etc.).
  // Intentar leer la relación existente antes de declarar fallo.
  const {
    data: recoveredData,
    error: recoveredError,
  } = await supabase
    .from("lead_workspaces")
    .select("workspace_id,lead_id,status,created_at")
    .eq("workspace_id", workspaceId)
    .eq("lead_id", leadId)
    .maybeSingle();
  if (recoveredError) {
    // Si el INSERT original falló, preservar el error original como causa raíz.
    // Solo usar el error de recuperación si el INSERT no tuvo error
    // (caso en que el INSERT pareció éxito pero .single() no devolvió filas).
    if (error) {
      throw error;
    }
    throw recoveredError;
  }
  if (recoveredData) {
    return mapProspectWorkspaceCreation(recoveredData);
  }
  // Si no hay error de Supabase pero tampoco datos, el INSERT no se persistió.
  if (error) {
    throw error;
  }
  throw new Error("PROSPECT_WORKSPACE_CREATION_RETURNED_NO_DATA");
}

export async function getActiveProspectWorkspace(
  workspaceId: string,
  userId: string,
  supabase?: ServerSupabaseClient
) {
  const client = supabase ?? (await createSupabaseServerClient());
  await validateWorkspaceMembership(client, workspaceId, userId);

  const {
    data,
    error,
  } = await client
    .from("lead_workspaces")
    .select(`
      *,
      prospect_leads (
        id,
        company_name,
        niche,
        location,
        website,
        email,
        phone,
        qualification,
        status
      )
    `)
    .eq("workspace_id", workspaceId)
    .eq("status", "active")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) {
    throw error;
  }

  return data;
}

export async function getProspectWorkspace(
  workspaceId: string,
  prospectWorkspaceId: string,
  userId: string,
  supabase?: ServerSupabaseClient
) {
  const client = supabase ?? (await createSupabaseServerClient());

  await validateWorkspaceMembership(client, workspaceId, userId);

  const {
    data,
    error,
  } = await client
    .from("lead_workspaces")
    .select(`
      *,
      prospect_leads (
        id,
        company_name,
        niche,
        location,
        website,
        email,
        phone,
        qualification,
        status
      )
    `)
    .eq("lead_id", prospectWorkspaceId)
    .eq("workspace_id", workspaceId)
    .single();

  if (error) {
    throw error;
  }

  return data;

}

export async function getActiveProspectWorkspaceCount(
  workspaceId: string,
  userId: string,
  supabase?: ServerSupabaseClient
): Promise<number> {
  const client = supabase ?? (await createSupabaseServerClient());

  await validateWorkspaceMembership(client, workspaceId, userId);

  const {
    data,
    error,
  } = await client
    .from("lead_workspaces")
    .select("lead_id")
    .eq("workspace_id", workspaceId)
    .eq("status", "active");

  if (error) {
    throw error;
  }

  return (data ?? []).length;
}

export async function getProspectWorkspaces(
  workspaceId: string,
  userId: string,
  supabase?: ServerSupabaseClient
) {
  const client = supabase ?? (await createSupabaseServerClient());

  await validateWorkspaceMembership(client, workspaceId, userId);

  const {
    data,
    error,
  } = await client
    .from("lead_workspaces")
    .select(`
      *,
      prospect_leads (
        id,
        company_name,
        niche,
        location,
        website,
        email,
        phone,
        qualification,
        status
      )
    `)
    .eq("workspace_id", workspaceId)
    .order("created_at", { ascending: false });

  if (error) {
    throw error;
  }

  return data ?? [];
}