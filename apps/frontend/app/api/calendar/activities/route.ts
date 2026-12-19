import { getServerContext } from "@/core/context/server-context";
import {
  createCalendarActivitySchema,
} from "@/features/calendar/contracts/calendar-domain.contracts";
import {
  calendarServiceCreateActivity,
  calendarServiceGetActivities,
} from "@/features/calendar/services/calendar-domain.service";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const context = await getServerContext(
      searchParams.get("workspaceId") ?? undefined,
    );

    const filters = {
      sourceDomain: searchParams.getAll("sourceDomain"),
      statuses: searchParams.getAll("statuses"),
    };

    const activities = await calendarServiceGetActivities(context.workspaceId, filters);

    return Response.json({ ok: true, activities });
  } catch (error) {
    console.error("GET CALENDAR ACTIVITIES ERROR:", error);
    return Response.json(
      { ok: false, error: "CALENDAR_ACTIVITIES_UNAVAILABLE" },
      { status: 500 },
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
    const parsed = createCalendarActivitySchema.safeParse(body);

    if (!parsed.success) {
      return Response.json(
        { ok: false, error: "CALENDAR_ACTIVITY_REQUEST_INVALID", issues: parsed.error.issues },
        { status: 400 },
      );
    }

    const activity = await calendarServiceCreateActivity(context.workspaceId, parsed.data);

    return Response.json({ ok: true, activity }, { status: 201 });
  } catch (error) {
    console.error("CREATE CALENDAR ACTIVITY ERROR:", error);
    return Response.json(
      { ok: false, error: "CALENDAR_ACTIVITY_CREATE_FAILED" },
      { status: 500 },
    );
  }
}
