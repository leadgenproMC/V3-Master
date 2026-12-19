import {
  createSupabaseServerClient,
} from "@/lib/supabase/server";

const MAX_FILE_SIZE = 2 * 1024 * 1024; // 2 MB

export async function POST(request: Request) {
  try {
    const supabase = await createSupabaseServerClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return Response.json({ error: "UNAUTHENTICATED" }, { status: 401 });
    }

    const formData = await request.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return Response.json({ error: "FILE_REQUIRED" }, { status: 400 });
    }

    const allowedTypes = ["image/png", "image/jpeg", "image/webp", "image/gif"];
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

    const fileExt = file.name.split(".").pop() ?? "png";
    const fileName = `${user.id}/avatar.${fileExt}`;

    const {
      error: uploadError,
    } = await supabase.storage
      .from("user-avatars")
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
    } = supabase.storage.from("user-avatars").getPublicUrl(fileName);

    const avatarUrl = urlData.publicUrl;

    const {
      error: updateError,
    } = await supabase
      .from("profiles")
      .upsert(
        {
          id: user.id,
          avatar_url: avatarUrl,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "id" },
      );

    if (updateError) {
      return Response.json(
        { error: updateError.message },
        { status: 500 },
      );
    }

    return Response.json({
      ok: true,
      avatarUrl,
    });
  } catch {
    return Response.json(
      { error: "AVATAR_UPLOAD_FAILED" },
      { status: 500 },
    );
  }
}

export async function DELETE() {
  try {
    const supabase = await createSupabaseServerClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return Response.json({ error: "UNAUTHENTICATED" }, { status: 401 });
    }

    const {
      data: profile,
      error: profileError,
    } = await supabase
      .from("profiles")
      .select("avatar_url")
      .eq("id", user.id)
      .maybeSingle();

    if (profileError) {
      return Response.json(
        { error: profileError.message },
        { status: 500 },
      );
    }

    if (profile?.avatar_url) {
      const url = new URL(profile.avatar_url);
      const pathParts = url.pathname.split("/");
      const bucketIndex = pathParts.indexOf("user-avatars");

      if (bucketIndex !== -1 && bucketIndex + 1 < pathParts.length) {
        const storagePath = pathParts.slice(bucketIndex + 1).join("/");

        const {
          error: deleteError,
        } = await supabase.storage
          .from("user-avatars")
          .remove([storagePath]);

        if (deleteError) {
          return Response.json(
            { error: deleteError.message },
            { status: 500 },
          );
        }
      }
    }

    const {
      error: updateError,
    } = await supabase
      .from("profiles")
      .upsert(
        {
          id: user.id,
          avatar_url: null,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "id" },
      );

    if (updateError) {
      return Response.json(
        { error: updateError.message },
        { status: 500 },
      );
    }

    return Response.json({ ok: true });
  } catch {
    return Response.json(
      { error: "AVATAR_DELETE_FAILED" },
      { status: 500 },
    );
  }
}
