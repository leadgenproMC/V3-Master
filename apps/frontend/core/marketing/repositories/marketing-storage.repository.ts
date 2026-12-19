import { createSupabaseServerClient } from "@/lib/supabase/server";

const BUCKET = "marketing-assets";

export async function uploadMarketingAssetFile(input: {
  workspaceId: string;
  userId: string;
  assetType: string;
  fileName: string;
  file: File;
}) {
  const supabase = await createSupabaseServerClient();

  // Verificar membresía en el workspace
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

  const safeFileName = input.fileName
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .replace(/_+/g, "_");

  const storagePath =
    `${input.workspaceId}/${input.assetType}/${crypto.randomUUID()}-${safeFileName}`;

  const {
    error,
  } = await supabase.storage
    .from(BUCKET)
    .upload(storagePath, input.file, {
      contentType: input.file.type || "application/octet-stream",
      upsert: false,
    });

  if (error) {
    throw error;
  }

  return {
    bucket: BUCKET,
    storagePath,
  };
}

export async function createMarketingAssetSignedUrl(
  storagePath: string,
  workspaceId: string,
  userId: string,
  expiresIn = 3600
) {
  const supabase = await createSupabaseServerClient();

  // Verificar membresía en el workspace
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

  const { data, error } = await supabase.storage
    .from(BUCKET)
    .createSignedUrl(storagePath, expiresIn);

  if (error) {
    throw error;
  }

  return data.signedUrl;
}

export async function removeMarketingAssetFile(
  storagePath: string,
  workspaceId: string,
  userId: string,
) {
  const supabase =
    await createSupabaseServerClient();

  // Verificar membresía en el workspace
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

  const {
    error,
  } = await supabase.storage
    .from(BUCKET)
    .remove([storagePath]);

  if (error) {
    throw error;
  }
}
