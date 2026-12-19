import { getServerContext } from "@/core/context/server-context";
import {
  createCalendarSchema,
  updateCalendarSchema,
} from "@/features/calendar/contracts/calendar-domain.contracts";
import {
  calendarServiceCreateCalendar,
  calendarServiceDeleteCalendar,
  calendarServiceGetCalendars,
  calendarServiceGetCalendarById,
} from "@/features/calendar/services/calendar-domain.service";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const context = await getServerContext(
      searchParams.get("workspaceId") ?? undefined,
    );

    const calendars = await calendarServiceGetCalendars(context.workspaceId);

    return Response.json({ ok: true, calendars });
  } catch (error) {
    console.error("GET CALENDARS ERROR:", error);
    return Response.json(
      { ok: false, error: "CALENDARS_UNAVAILABLE" },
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
    const parsed = createCalendarSchema.safeParse(body);

    if (!parsed.success) {
      return Response.json(
        { ok: false, error: "CALENDAR_REQUEST_INVALID", issues: parsed.error.issues },
        { status: 400 },
      );
    }

    const calendar = await calendarServiceCreateCalendar(
      context.workspaceId,
      context.userId,
      parsed.data,
    );

    return Response.json({ ok: true, calendar }, { status: 201 });
  } catch (error) {
    console.error("CREATE CALENDAR ERROR:", error);
    return Response.json(
      { ok: false, error: "CALENDAR_CREATE_FAILED" },
      { status: 500 },
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const context = await getServerContext(
      searchParams.get("workspaceId") ?? undefined,
    );
    const body: unknown = await request.json();
    const parsed = updateCalendarSchema.safeParse(body);

    if (!parsed.success) {
      return Response.json(
        { ok: false, error: "CALENDAR_UPDATE_INVALID", issues: parsed.error.issues },
        { status: 400 },
      );
    }

    const calendarId = searchParams.get("id");
    if (!calendarId) {
      return Response.json(
        { ok: false, error: "CALENDAR_ID_REQUIRED" },
        { status: 400 },
      );
    }

    const calendar = await calendarServiceGetCalendarById(
      calendarId,
      context.workspaceId,
    );
    if (!calendar) {
      return Response.json(
        { ok: false, error: "CALENDAR_NOT_FOUND" },
        { status: 404 },
      );
    }

    // Note: updateCalendar not yet exposed in service, direct repo update
    const { updateCalendar } = await import("@/features/calendar/repositories/calendar-domain.repository");
    const updated = await updateCalendar(calendarId, context.workspaceId, parsed.data);

    if (!updated) {
      return Response.json(
        { ok: false, error: "CALENDAR_NOT_FOUND_OR_NOT_EDITABLE" },
        { status: 404 },
      );
    }

    return Response.json({ ok: true, calendar: updated });
  } catch (error) {
    console.error("UPDATE CALENDAR ERROR:", error);
    return Response.json(
      { ok: false, error: "CALENDAR_UPDATE_FAILED" },
      { status: 500 },
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const context = await getServerContext(
      searchParams.get("workspaceId") ?? undefined,
    );
    const calendarId = searchParams.get("id");

    if (!calendarId) {
      return Response.json(
        { ok: false, error: "CALENDAR_ID_REQUIRED" },
        { status: 400 },
      );
    }

    await calendarServiceDeleteCalendar(calendarId, context.workspaceId, context.userId);

    return Response.json({ ok: true });
  } catch (error) {
    console.error("DELETE CALENDAR ERROR:", error);
    return Response.json(
      { ok: false, error: "CALENDAR_DELETE_FAILED" },
      { status: 500 },
    );
  }
}
