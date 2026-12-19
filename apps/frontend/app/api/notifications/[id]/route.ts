import {
  createSupabaseServerClient,
} from "@/lib/supabase/server";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const supabase = await createSupabaseServerClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return Response.json({ error: "UNAUTHENTICATED" }, { status: 401 });
    }

    const { id } = await params;

    const {
      data: notification,
      error: fetchError,
    } = await supabase
      .from("notifications")
      .select("id, user_id")
      .eq("id", id)
      .maybeSingle();

    if (fetchError || !notification) {
      return Response.json(
        { error: "NOTIFICATION_NOT_FOUND" },
        { status: 404 },
      );
    }

    if (notification.user_id !== user.id) {
      return Response.json(
        { error: "FORBIDDEN" },
        { status: 403 },
      );
    }

    const {
      error: updateError,
    } = await supabase
      .from("notifications")
      .update({ read: true, updated_at: new Date().toISOString() })
      .eq("id", id)
      .eq("user_id", user.id);

    if (updateError) {
      return Response.json(
        { error: updateError.message },
        { status: 500 },
      );
    }

    return Response.json({ ok: true });
  } catch {
    return Response.json(
      { error: "NOTIFICATION_UPDATE_FAILED" },
      { status: 500 },
    );
  }
}
