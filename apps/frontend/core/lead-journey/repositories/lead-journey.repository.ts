import {
  createSupabaseServerClient,
} from "@/lib/supabase/server";

import type {
  LeadJourney,
  LeadJourneyStatus,
} from "@/types/tenant.types";

export async function createLeadJourney({
  workspaceId,
  userId,
  prospectId,
  prospectName,
}: {
  workspaceId: string;
  userId: string;
  prospectId: string;
  prospectName?: string;
}) {
  const supabase =
    await createSupabaseServerClient();

  const {
    data,
    error,
  } = await supabase
    .from("lead_journeys")
    .insert({
      workspace_id: workspaceId,
      user_id: userId,
      prospect_id: prospectId,
      prospect_name: prospectName ?? null,
      status: "identified",
      credit_reserved: false,
      credit_consumed: false,
      credit_amount: 1,
    })
    .select()
    .single();

  if (error) {
    throw error;
  }

  return data as LeadJourney;
}

export async function reserveCreditForLeadJourney(
  leadJourneyId: string,
) {
  const supabase =
    await createSupabaseServerClient();

  const {
    data,
    error,
  } = await supabase
    .from("lead_journeys")
    .update({
      status: "reserved",
      credit_reserved: true,
    })
    .eq("id", leadJourneyId)
    .select()
    .single();

  if (error) {
    throw error;
  }

  return data as LeadJourney;
}

export async function consumeCreditForLeadJourney(
  leadJourneyId: string,
) {
  const supabase =
    await createSupabaseServerClient();

  const {
    data,
    error,
  } = await supabase
    .from("lead_journeys")
    .update({
      status: "completed",
      credit_consumed: true,
      credit_consumed_at: new Date().toISOString(),
      completed_at: new Date().toISOString(),
    })
    .eq("id", leadJourneyId)
    .select()
    .single();

  if (error) {
    throw error;
  }

  return data as LeadJourney;
}

export async function releaseCreditForLeadJourney(
  leadJourneyId: string,
) {
  const supabase =
    await createSupabaseServerClient();

  const {
    data,
    error,
  } = await supabase
    .from("lead_journeys")
    .update({
      status: "cancelled",
      credit_reserved: false,
    })
    .eq("id", leadJourneyId)
    .select()
    .single();

  if (error) {
    throw error;
  }

  return data as LeadJourney;
}

export async function getLeadJourneysByWorkspace(
  workspaceId: string,
): Promise<LeadJourney[]> {
  const supabase =
    await createSupabaseServerClient();

  const {
    data,
    error,
  } = await supabase
    .from("lead_journeys")
    .select("*")
    .eq("workspace_id", workspaceId)
    .order("created_at", { ascending: false });

  if (error) {
    throw error;
  }

  return (data ?? []) as LeadJourney[];
}

export async function getLeadJourneyById(
  leadJourneyId: string,
): Promise<LeadJourney | null> {
  const supabase =
    await createSupabaseServerClient();

  const {
    data,
    error,
  } = await supabase
    .from("lead_journeys")
    .select("*")
    .eq("id", leadJourneyId)
    .single();

  if (error) {
    return null;
  }

  return data as LeadJourney;
}
