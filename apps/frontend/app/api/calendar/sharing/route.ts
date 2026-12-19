import { getServerContext } from "@/core/context/server-context";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { z } from "zod";

const shareRequestSchema = z.object({
  memberUserId: z.string().uuid(),
  permissionLevel: z.enum(["read", "edit"]),
}).strict();

const revokeRequestSchema = z.object({
  memberUserId: z.string().uuid(),
}).strict();

export async function GET(request: Request) {
  try {
    const requestUrl = new URL(request.url);
    const context = await getServerContext(
      requestUrl.searchParams.get("workspaceId") ?? undefined,
    );
    const supabase = await createSupabaseServerClient();
    const { data: calendar, error: calendarError } = await supabase
      .from("calendars")
      .select("id")
      .eq("workspace_id", context.workspaceId)
      .eq("owner_user_id", context.userId)
      .single();

    if (calendarError || !calendar) {
      return Response.json({ ok: false, error: "CALENDAR_NOT_FOUND" }, { status: 404 });
    }

    const [memberResult, permissionResult] = await Promise.all([
      supabase.rpc("list_calendar_share_candidates", {
        p_workspace_id: context.workspaceId,
      }),
      supabase
        .from("calendar_permissions")
        .select("grantee_user_id, permission_level")
        .eq("calendar_id", calendar.id),
    ]);

    if (memberResult.error || permissionResult.error) {
      throw memberResult.error ?? permissionResult.error;
    }

    return Response.json({
      ok: true,
      calendarId: calendar.id,
      members: (memberResult.data ?? []).map((member: { user_id: string; display_name: string }) => ({
        userId: member.user_id,
        name: member.display_name,
      })),
      permissions: permissionResult.data ?? [],
    });
  } catch (error) {
    console.error("GET CALENDAR SHARING ERROR:", error);
    return Response.json({ ok: false, error: "CALENDAR_SHARING_UNAVAILABLE" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const requestUrl = new URL(request.url);
    const context = await getServerContext(
      requestUrl.searchParams.get("workspaceId") ?? undefined,
    );
    const body = await request.json();
    const parsed = shareRequestSchema.safeParse(body);

    if (!parsed.success) {
      return Response.json({ ok: false, error: "CALENDAR_SHARE_REQUEST_INVALID" }, { status: 400 });
    }

    const supabase = await createSupabaseServerClient();
    const { data: calendar, error: calendarError } = await supabase
      .from("calendars")
      .select("id")
      .eq("workspace_id", context.workspaceId)
      .eq("owner_user_id", context.userId)
      .single();

    if (calendarError || !calendar) {
      return Response.json({ ok: false, error: "CALENDAR_NOT_FOUND" }, { status: 404 });
    }

    const { data: member, error: memberError } = await supabase
      .from("workspace_members")
      .select("user_id")
      .eq("workspace_id", context.workspaceId)
      .eq("user_id", parsed.data.memberUserId)
      .maybeSingle();

    if (memberError || !member || member.user_id === context.userId) {
      return Response.json({ ok: false, error: "CALENDAR_MEMBER_INVALID" }, { status: 400 });
    }

    const { data, error } = await supabase
      .from("calendar_permissions")
      .upsert({
        workspace_id: context.workspaceId,
        calendar_id: calendar.id,
        grantee_user_id: member.user_id,
        granted_by: context.userId,
        permission_level: parsed.data.permissionLevel,
      }, { onConflict: "calendar_id,grantee_user_id" })
      .select("grantee_user_id, permission_level")
      .single();

    if (error) {
      throw error;
    }

    return Response.json({ ok: true, permission: data });
  } catch (error) {
    console.error("UPSERT CALENDAR PERMISSION ERROR:", error);
    return Response.json({ ok: false, error: "CALENDAR_PERMISSION_SAVE_FAILED" }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const requestUrl = new URL(request.url);
    const context = await getServerContext(
      requestUrl.searchParams.get("workspaceId") ?? undefined,
    );
    const body = await request.json();
    const parsed = revokeRequestSchema.safeParse(body);

    if (!parsed.success) {
      return Response.json({ ok: false, error: "CALENDAR_REVOKE_REQUEST_INVALID" }, { status: 400 });
    }

    const supabase = await createSupabaseServerClient();
    const { data: calendar, error: calendarError } = await supabase
      .from("calendars")
      .select("id")
      .eq("workspace_id", context.workspaceId)
      .eq("owner_user_id", context.userId)
      .single();

    if (calendarError || !calendar) {
      return Response.json({ ok: false, error: "CALENDAR_NOT_FOUND" }, { status: 404 });
    }

    const { error } = await supabase
      .from("calendar_permissions")
      .delete()
      .eq("calendar_id", calendar.id)
      .eq("grantee_user_id", parsed.data.memberUserId);

    if (error) {
      throw error;
    }

    return Response.json({ ok: true });
  } catch (error) {
    console.error("DELETE CALENDAR PERMISSION ERROR:", error);
    return Response.json({ ok: false, error: "CALENDAR_PERMISSION_REVOKE_FAILED" }, { status: 500 });
  }
}
