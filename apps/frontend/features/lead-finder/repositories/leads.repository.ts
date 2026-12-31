import {
  createSupabaseAdmin,
} from "@/lib/supabase/admin";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { ServerSupabaseClient } from "@/lib/supabase/server";

import {
  mapLeadFromDatabase,
} from "@/features/lead-finder/mappers/lead.mapper";

import type {
  Lead,
} from "@/core/domain/lead";

import type {
  LeadMetrics,
} from "@/features/lead-finder/types/lead-metrics.types";

import type {
  LeadListQuery,
} from "@/features/lead-finder/types/lead-list.types";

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

export async function getWorkspaceLeads({
  workspaceId,
  filters,
  userId,
}: LeadListQuery & { userId: string }): Promise<Lead[]> {
  const supabase = await createSupabaseAdmin();

  await validateWorkspaceMembership(supabase, workspaceId, userId);

  let query = supabase
    .from("prospect_leads")
    .select(
      "id, workspace_id, niche, company_name, location, website, email, phone, qualification, status, created_at",
    )
    .eq("workspace_id", workspaceId);

  if (filters?.status) {
    query = query.eq(
      "status",
      filters.status,
    );
  }

  if (filters?.qualification) {
    query = query.eq(
      "qualification",
      filters.qualification,
    );
  }

  if (filters?.search) {
    query = query.or(
      [
        `company_name.ilike.%${filters.search}%`,
        `niche.ilike.%${filters.search}%`,
        `location.ilike.%${filters.search}%`,
      ].join(","),
    );
  }

  const {
    data,
    error,
  } = await query
    .order("created_at", {
      ascending: false,
    })
    .order("id", {
      ascending: false,
    });

  if (error) {
    throw error;
  }

  return (data ?? []).map(
    mapLeadFromDatabase,
  );
}

export async function getLeadById(
  workspaceId: string,
  leadId: string,
  userId: string,
) {
  const supabase = await createSupabaseAdmin();

  await validateWorkspaceMembership(supabase, workspaceId, userId);

  const {
    data,
    error,
  } = await supabase
    .from("prospect_leads")
    .select("*")
    .eq("id", leadId)
    .eq("workspace_id", workspaceId)
    .maybeSingle();

  if (error) {
    throw error;
  }

  if (!data) {
    return null;
  }

  return mapLeadFromDatabase(data);
}

export async function getWorkspaceLeadMetrics(
  workspaceId: string,
  userId: string,
): Promise<LeadMetrics> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user || user.id !== userId) {
    throw new Error("UNAUTHENTICATED");
  }
  await validateWorkspaceMembership(supabase, workspaceId, userId);

  const {
    data: leads,
    error,
  } = await supabase
    .from("prospect_leads")
    .select("id, status, created_at")
    .eq("workspace_id", workspaceId);

  if (error) {
    throw error;
  }

  const rows = leads ?? [];

  const today = startOfDay(new Date());
  const weekStart = startOfWeek(today);
  const monthStart = startOfMonth(today);

  let total = 0;
  let todayCount = 0;
  let thisWeekCount = 0;
  let thisMonthCount = 0;

  const byStatus: Record<string, number> = {
    new: 0,
    contacted: 0,
    qualified: 0,
    won: 0,
    lost: 0,
  };

  for (const row of rows) {
    total += 1;

    const createdAt = new Date(row.created_at);
    if (createdAt >= today) {
      todayCount += 1;
    }
    if (createdAt >= weekStart) {
      thisWeekCount += 1;
    }
    if (createdAt >= monthStart) {
      thisMonthCount += 1;
    }

    // No se inventan equivalencias: solo se cuentan los estados del contrato.
    const status = String(row.status ?? "");
    if (Object.prototype.hasOwnProperty.call(byStatus, status)) {
      byStatus[status] += 1;
    }
  }

  return {
    total,
    today: todayCount,
    thisWeek: thisWeekCount,
    thisMonth: thisMonthCount,
    byStatus: {
      new: byStatus.new ?? 0,
      contacted: byStatus.contacted ?? 0,
      qualified: byStatus.qualified ?? 0,
      won: byStatus.won ?? 0,
      lost: byStatus.lost ?? 0,
    },
  };
}

function startOfDay(date: Date): Date {
  const result = new Date(date);
  result.setHours(0, 0, 0, 0);
  return result;
}

function startOfWeek(date: Date): Date {
  const result = startOfDay(date);
  result.setDate(result.getDate() - result.getDay());
  return result;
}

function startOfMonth(date: Date): Date {
  const result = startOfDay(date);
  result.setDate(1);
  return result;
}
