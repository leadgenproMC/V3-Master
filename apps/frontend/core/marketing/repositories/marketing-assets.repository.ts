import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { MarketingAssetType } from "../types/marketing-customization.types";

export async function getMarketingAssets(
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
    .from("marketing_assets")
    .select("*")
    .eq("workspace_id", workspaceId)
    .order("created_at", { ascending: false });

  if (error) throw error;

  return data ?? [];
}

export async function getMarketingAssetById(
  assetId: string,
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
    .single();

  if (memberError || !member) {
    throw new Error("WORKSPACE_ACCESS_DENIED");
  }

  const { data, error } = await supabase
    .from("marketing_assets")
    .select("*")
    .eq("id", assetId)
    .maybeSingle();

  if (error) throw error;

  return data;
}

export async function createMarketingAsset(input: {
  id: string;
  workspaceId: string;
  userId: string;
  brandProfileId?: string | null;
  channelProfileId?: string | null;
  assetType: MarketingAssetType;
  fileName: string;
  storagePath: string;
  mimeType?: string | null;
  fileSize?: number | null;
  altText?: string | null;
  metadata?: Record<string, unknown>;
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
    .from("marketing_assets")
    .insert({
      id: input.id,
      workspace_id: input.workspaceId,
      brand_profile_id: input.brandProfileId ?? null,
      channel_profile_id: input.channelProfileId ?? null,
      asset_type: input.assetType,
      file_name: input.fileName,
      storage_path: input.storagePath,
      mime_type: input.mimeType ?? null,
      file_size: input.fileSize ?? null,
      alt_text: input.altText ?? null,
      metadata: input.metadata ?? {},
    })
    .select()
    .single();

  if (error) throw error;

  return data;
}

export async function deleteMarketingAsset(
  assetId: string,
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
    .single();

  if (memberError || !member) {
    throw new Error("WORKSPACE_ACCESS_DENIED");
  }

  const { error } = await supabase
    .from("marketing_assets")
    .delete()
    .eq("id", assetId);

  if (error) throw error;
}
