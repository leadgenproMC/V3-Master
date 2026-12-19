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
      data: notifications,
      error,
    } = await supabase
      .from("notifications")
      .select("id, title, body, type, read, data, created_at, updated_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(50);

    if (error) {
      return Response.json({ error: error.message }, { status: 500 });
    }

    const unreadCount =
      notifications?.filter((n) => !n.read).length ?? 0;

    return Response.json({
      notifications: notifications ?? [],
      unreadCount,
    });
  } catch {
    return Response.json(
      { error: "NOTIFICATIONS_FETCH_FAILED" },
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
    const { markAllRead } = body;

    if (markAllRead) {
      const {
        error: updateError,
      } = await supabase
        .from("notifications")
        .update({ read: true, updated_at: new Date().toISOString() })
        .eq("user_id", user.id)
        .eq("read", false);

      if (updateError) {
        return Response.json(
          { error: updateError.message },
          { status: 500 },
        );
      }

      return Response.json({ ok: true, markAllRead: true });
    }

    return Response.json(
      { error: "INVALID_ACTION" },
      { status: 400 },
    );
  } catch {
    return Response.json(
      { error: "NOTIFICATIONS_UPDATE_FAILED" },
      { status: 500 },
    );
  }
}
