import {
  createSupabaseServerClient,
} from "@/lib/supabase/server";

export async function GET() {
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
      .select("id, full_name, avatar_url, email")
      .eq("id", user.id)
      .maybeSingle();

    if (profileError) {
      return Response.json(
        { error: profileError.message },
        { status: 500 },
      );
    }

    return Response.json({
      profile: {
        id: profile?.id ?? user.id,
        fullName: profile?.full_name ?? user.user_metadata?.full_name ?? null,
        email: profile?.email ?? user.email ?? null,
        avatarUrl: profile?.avatar_url ?? null,
        themePreference: (profile as any)?.theme_preference ?? "system",
      },
    });
  } catch {
    return Response.json(
      { error: "PROFILE_FETCH_FAILED" },
      { status: 500 },
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const supabase = await createSupabaseServerClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return Response.json({ error: "UNAUTHENTICATED" }, { status: 401 });
    }

    const body = await request.json();
    const { fullName, themePreference } = body;

    const {
      error: updateError,
    } = await supabase
      .from("profiles")
      .upsert(
        {
          id: user.id,
          full_name: fullName ?? null,
          theme_preference: themePreference ?? null,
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
      { error: "PROFILE_UPDATE_FAILED" },
      { status: 500 },
    );
  }
}
