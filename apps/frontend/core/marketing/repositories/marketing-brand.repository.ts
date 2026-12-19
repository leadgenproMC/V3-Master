import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function getMarketingBrandProfile(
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
    .from("marketing_brand_profiles")
    .select("*")
    .eq("workspace_id", workspaceId)
    .maybeSingle();

  if (error) throw error;

  return data;
}

export async function upsertMarketingBrandProfile(input: {
  workspaceId: string;
  userId: string;
  brandName?: string | null;
  logoAssetId?: string | null;
  primaryColor?: string | null;
  secondaryColor?: string | null;
  accentColor?: string | null;
  fontFamily?: string | null;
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
    .from("marketing_brand_profiles")
    .upsert(
      {
        workspace_id: input.workspaceId,
        brand_name: input.brandName ?? null,
        logo_asset_id: input.logoAssetId ?? null,
        primary_color: input.primaryColor ?? null,
        secondary_color: input.secondaryColor ?? null,
        accent_color: input.accentColor ?? null,
        font_family: input.fontFamily ?? null,
      },
      { onConflict: "workspace_id" }
    )
    .select()
    .single();

  if (error) throw error;

  return data;
}
