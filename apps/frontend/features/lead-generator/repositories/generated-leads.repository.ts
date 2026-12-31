import {
  createSupabaseAdmin,
} from "@/lib/supabase/admin";

import type { ServerSupabaseClient } from "@/lib/supabase/server";

import {
  toDomainQualification,
} from "@/core/domain/lead/lead.qualification-converter";

import type { GeneratedLeadReadDTO } from "../dto/generated-lead-read.dto";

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
    throw new Error("WORKSPACE_ACCESS_DENIED");
  }
}

const GENERATED_LEADS_WINDOW_MS = 24 * 60 * 60 * 1000;

export async function getRecentGeneratedLeads(
  workspaceId: string,
  userId: string,
): Promise<GeneratedLeadReadDTO[]> {
  const supabase = await createSupabaseAdmin();

  await validateWorkspaceMembership(supabase, workspaceId, userId);

  const cutoff = new Date(
    Date.now() - GENERATED_LEADS_WINDOW_MS,
  ).toISOString();

  const { data, error } = await supabase
    .from("prospect_leads")
    .select(
      "id, workspace_id, niche, company_name, contact_name, location, website, email, phone, status, qualification, created_at, lead_generation_results!inner(status)",
    )
    .eq("workspace_id", workspaceId)
    .eq("lead_generation_results.status", "delivered")
    .gte("created_at", cutoff)
    .order("created_at", { ascending: false });

  if (error) {
    throw error;
  }

  return (data ?? []).map((row: { id: string; workspace_id: string; niche: string | null; company_name: string | null; contact_name: string | null; location: string | null; website: string | null; email: string | null; phone: string | null; status: string | null; qualification: string | null; created_at: string; lead_generation_results?: { status: string } | null }) => ({
    id: row.id,
    workspaceId: row.workspace_id,
    niche: row.niche ?? null,
    companyName: row.company_name ?? null,
    name: row.contact_name ?? null,
    location: row.location ?? null,
    website: row.website ?? null,
    email: row.email ?? null,
    phone: row.phone ?? null,

    status: row.status ?? null,
    qualification: toDomainQualification(row.qualification),
    createdAt: row.created_at,
  }));
}
