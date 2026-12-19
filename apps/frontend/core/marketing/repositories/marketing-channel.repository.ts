import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { MarketingChannel } from "../types/marketing-customization.types";

export async function getMarketingChannelProfile(
  workspaceId: string,
  userId: string,
  channel: MarketingChannel
) {
  const supabase = await createSupabaseServerClient();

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

  const { data, error } = await supabase
    .from("marketing_channel_profiles")
    .select("*")
    .eq("workspace_id", workspaceId)
    .eq("channel", channel)
    .maybeSingle();

  if (error) throw error;

  return data;
}

export async function getMarketingChannelProfiles(
  workspaceId: string,
  userId: string,
) {
  const supabase = await createSupabaseServerClient();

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

  const { data, error } = await supabase
    .from("marketing_channel_profiles")
    .select("*")
    .eq("workspace_id", workspaceId)
    .order("channel");

  if (error) throw error;

  return data ?? [];
}

export async function upsertMarketingChannelProfile(input: {
  workspaceId: string;
  userId: string;
  channel: MarketingChannel;
  displayName?: string | null;
  senderName?: string | null;
  senderEmail?: string | null;
  replyTo?: string | null;
  signature?: string | null;
  footerText?: string | null;
  privacyUrl?: string | null;
  termsUrl?: string | null;
  unsubscribeEnabled?: boolean;
  settings?: Record<string, unknown>;
}) {
  const supabase = await createSupabaseServerClient();

  const {
    data: member,
    error: memberError,
  } = await supabase
    .from("workspace_members")
    .select("workspace_id")
    .eq("user_id", input.userId)
    .eq("workspace_id", input.workspaceId)
    .single();

  if (memberError || !member) {
    throw new Error("WORKSPACE_ACCESS_DENIED");
  }

  const { data, error } = await supabase
    .from("marketing_channel_profiles")
    .upsert(
      {
        workspace_id: input.workspaceId,
        channel: input.channel,
        display_name: input.displayName ?? null,
        sender_name: input.senderName ?? null,
        sender_email: input.senderEmail ?? null,
        reply_to: input.replyTo ?? null,
        signature: input.signature ?? null,
        footer_text: input.footerText ?? null,
        privacy_url: input.privacyUrl ?? null,
        terms_url: input.termsUrl ?? null,
        unsubscribe_enabled: input.unsubscribeEnabled ?? true,
        settings: input.settings ?? {},
      },
      { onConflict: "workspace_id,channel" }
    )
    .select()
    .single();

  if (error) throw error;

  return data;
}
