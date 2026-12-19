import { getServerContext } from "@/core/context/server-context";
import {
  createAvailabilityRuleSchema,
} from "@/features/calendar/contracts/calendar-domain.contracts";
import { createAvailabilityRule, getAvailabilityRules } from "@/features/calendar/repositories/calendar-domain.repository";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const context = await getServerContext(
      searchParams.get("workspaceId") ?? undefined,
    );
    const calendarId = searchParams.get("calendarId");

    if (!calendarId) {
      return Response.json(
        { ok: false, error: "CALENDAR_ID_REQUIRED" },
        { status: 400 },
      );
    }

    const supabase = await createSupabaseServerClient();
    const { data: calendar, error: calError } = await supabase
      .from("calendars")
      .select("id")
      .eq("id", calendarId)
      .eq("workspace_id", context.workspaceId)
      .maybeSingle();

    if (calError || !calendar) {
      return Response.json(
        { ok: false, error: "CALENDAR_NOT_FOUND" },
        { status: 404 },
      );
    }

    const rules = await getAvailabilityRules(calendarId);

    return Response.json({ ok: true, rules });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    const status = message === "UNAUTHENTICATED"
      ? 401
      : 500;

    console.error("GET AVAILABILITY RULES ERROR:", error);
    return Response.json(
      { ok: false, error: message === "UNAUTHENTICATED" ? "UNAUTHENTICATED" : "AVAILABILITY_RULES_UNAVAILABLE" },
      { status },
    );
  }
}

export async function POST(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const context = await getServerContext(
      searchParams.get("workspaceId") ?? undefined,
    );
    const body: unknown = await request.json();
    const parsed = createAvailabilityRuleSchema.safeParse(body);

    if (!parsed.success) {
      return Response.json(
        { ok: false, error: "AVAILABILITY_RULE_REQUEST_INVALID", issues: parsed.error.issues },
        { status: 400 },
      );
    }

    const rule = await createAvailabilityRule(context.workspaceId, parsed.data);

    return Response.json({ ok: true, rule }, { status: 201 });
  } catch (error) {
    console.error("CREATE AVAILABILITY RULE ERROR:", error);
    return Response.json(
      { ok: false, error: "AVAILABILITY_RULE_CREATE_FAILED" },
      { status: 500 },
    );
  }
}
