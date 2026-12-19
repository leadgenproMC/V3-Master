import {
  createSupabaseServerClient,
} from "@/lib/supabase/server";

import {
  getServerContext,
} from "@/core/context/server-context";

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB

export async function GET() {
  try {
    const context = await getServerContext();
    const supabase = await createSupabaseServerClient();

    const {
      data: brandProfile,
      error,
    } = await supabase
      .from("marketing_brand_profiles")
      .select("logo_asset_id")
      .eq("workspace_id", context.workspaceId)
      .maybeSingle();

    if (error) {
      return Response.json({ error: error.message }, { status: 500 });
    }

    const hasOrganization = Boolean(brandProfile);

    if (!brandProfile?.logo_asset_id) {
      return Response.json({
        logoUrl: null,
        hasOrganization,
      });
    }

    const {
      data: asset,
      error: assetError,
    } = await supabase
      .from("marketing_assets")
      .select("storage_path")
      .eq("id", brandProfile.logo_asset_id)
      .eq("workspace_id", context.workspaceId)
      .maybeSingle();

    if (assetError) {
      return Response.json({ error: assetError.message }, { status: 500 });
    }

    if (!asset?.storage_path) {
      return Response.json({
        logoUrl: null,
        hasOrganization,
      });
    }

    const {
      data: urlData,
    } = supabase.storage
      .from("marketing-assets")
      .getPublicUrl(asset.storage_path);

    return Response.json({
      logoUrl: urlData.publicUrl,
      hasOrganization,
    });
  } catch {
    return Response.json(
      { error: "ORGANIZATION_LOGO_FETCH_FAILED" },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const context = await getServerContext();
    const supabase = await createSupabaseServerClient();

    const formData = await request.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return Response.json({ error: "FILE_REQUIRED" }, { status: 400 });
    }

    const allowedTypes = ["image/png", "image/jpeg", "image/webp", "image/gif", "image/svg+xml"];
    if (!allowedTypes.includes(file.type)) {
      return Response.json(
        { error: "INVALID_FILE_TYPE" },
        { status: 400 },
      );
    }

    if (file.size > MAX_FILE_SIZE) {
      return Response.json(
        { error: "FILE_TOO_LARGE" },
        { status: 400 },
      );
    }

    // Delete existing logo asset if present
    const {
      data: brandProfile,
      error: profileError,
    } = await supabase
      .from("marketing_brand_profiles")
      .select("logo_asset_id")
      .eq("workspace_id", context.workspaceId)
      .maybeSingle();

    if (profileError) {
      return Response.json({ error: profileError.message }, { status: 500 });
    }

    if (brandProfile?.logo_asset_id) {
      const {
        data: existingAsset,
        error: assetError,
      } = await supabase
        .from("marketing_assets")
        .select("storage_path")
        .eq("id", brandProfile.logo_asset_id)
        .maybeSingle();

      if (!assetError && existingAsset?.storage_path) {
        await supabase.storage
          .from("marketing-assets")
          .remove([existingAsset.storage_path]);

        await supabase
          .from("marketing_assets")
          .delete()
          .eq("id", brandProfile.logo_asset_id);
      }
    }

    const fileExt = file.name.split(".").pop() ?? "png";
    const fileName = `${context.workspaceId}/logo.${fileExt}`;

    const {
      error: uploadError,
    } = await supabase.storage
      .from("marketing-assets")
      .upload(fileName, file, {
        cacheControl: "3600",
        upsert: true,
        contentType: file.type,
      });

    if (uploadError) {
      return Response.json(
        { error: uploadError.message },
        { status: 500 },
      );
    }

    const {
      data: urlData,
    } = supabase.storage.from("marketing-assets").getPublicUrl(fileName);

    const storagePath = urlData.publicUrl;

    // Insert marketing asset record
    const {
      data: newAsset,
      error: assetInsertError,
    } = await supabase
      .from("marketing_assets")
      .insert({
        workspace_id: context.workspaceId,
        asset_type: "logo",
        file_name: file.name,
        storage_path: fileName,
        mime_type: file.type,
        file_size: file.size,
      })
      .select()
      .single();

    if (assetInsertError) {
      return Response.json(
        { error: assetInsertError.message },
        { status: 500 },
      );
    }

    // Update or insert brand profile with logo reference
    if (brandProfile) {
      const {
        error: updateError,
      } = await supabase
        .from("marketing_brand_profiles")
        .update({ logo_asset_id: newAsset.id })
        .eq("workspace_id", context.workspaceId);

      if (updateError) {
        return Response.json(
          { error: updateError.message },
          { status: 500 },
        );
      }
    } else {
      const {
        error: insertError,
      } = await supabase
        .from("marketing_brand_profiles")
        .insert({
          workspace_id: context.workspaceId,
          logo_asset_id: newAsset.id,
        });

      if (insertError) {
        return Response.json(
          { error: insertError.message },
          { status: 500 },
        );
      }
    }

    return Response.json({
      ok: true,
      logoUrl: storagePath,
    });
  } catch {
    return Response.json(
      { error: "ORGANIZATION_LOGO_UPLOAD_FAILED" },
      { status: 500 },
    );
  }
}

export async function DELETE() {
  try {
    const context = await getServerContext();
    const supabase = await createSupabaseServerClient();

    const {
      data: brandProfile,
      error: profileError,
    } = await supabase
      .from("marketing_brand_profiles")
      .select("logo_asset_id")
      .eq("workspace_id", context.workspaceId)
      .maybeSingle();

    if (profileError) {
      return Response.json({ error: profileError.message }, { status: 500 });
    }

    if (brandProfile?.logo_asset_id) {
      const {
        data: asset,
        error: assetError,
      } = await supabase
        .from("marketing_assets")
        .select("storage_path")
        .eq("id", brandProfile.logo_asset_id)
        .maybeSingle();

      if (!assetError && asset?.storage_path) {
        await supabase.storage
          .from("marketing-assets")
          .remove([asset.storage_path]);

        await supabase
          .from("marketing_assets")
          .delete()
          .eq("id", brandProfile.logo_asset_id);
      }

      const {
        error: updateError,
      } = await supabase
        .from("marketing_brand_profiles")
        .update({ logo_asset_id: null })
        .eq("workspace_id", context.workspaceId);

      if (updateError) {
        return Response.json(
          { error: updateError.message },
          { status: 500 },
        );
      }
    }

    return Response.json({ ok: true });
  } catch {
    return Response.json(
      { error: "ORGANIZATION_LOGO_DELETE_FAILED" },
      { status: 500 },
    );
  }
}
