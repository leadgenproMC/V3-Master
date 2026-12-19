import { getServerContext } from "@/core/context/server-context";
import {
  createCalendarEventSchema,
  updateCalendarEventSchema,
} from "@/features/calendar/contracts/calendar-domain.contracts";
import {
  calendarServiceCreateEvent,
  calendarServiceDeleteEvent,
  calendarServiceGetEvents,
  calendarServiceGetEventById,
} from "@/features/calendar/services/calendar-domain.service";
import { updateCalendarEvent } from "@/features/calendar/repositories/calendar-domain.repository";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const context = await getServerContext(
      searchParams.get("workspaceId") ?? undefined,
    );

    const filters = {
      calendarIds: searchParams.getAll("calendarIds"),
      startFrom: searchParams.get("startFrom") ?? undefined,
      endTo: searchParams.get("endTo") ?? undefined,
      eventTypes: searchParams.getAll("eventTypes"),
      statuses: searchParams.getAll("statuses"),
    };

    const events = await calendarServiceGetEvents(context.workspaceId, filters);

    return Response.json({ ok: true, events });
  } catch (error) {
    console.error("GET CALENDAR EVENTS ERROR:", error);
    return Response.json(
      { ok: false, error: "CALENDAR_EVENTS_UNAVAILABLE" },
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
    const parsed = createCalendarEventSchema.safeParse(body);

    if (!parsed.success) {
      return Response.json(
        { ok: false, error: "CALENDAR_EVENT_REQUEST_INVALID", issues: parsed.error.issues },
        { status: 400 },
      );
    }

    const event = await calendarServiceCreateEvent(
      context.workspaceId,
      context.userId,
      parsed.data,
    );

    return Response.json({ ok: true, event }, { status: 201 });
  } catch (error) {
    console.error("CREATE CALENDAR EVENT ERROR:", error);
    return Response.json(
      { ok: false, error: "CALENDAR_EVENT_CREATE_FAILED" },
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
    const parsed = updateCalendarEventSchema.safeParse(body);

    if (!parsed.success) {
      return Response.json(
        { ok: false, error: "CALENDAR_EVENT_UPDATE_INVALID", issues: parsed.error.issues },
        { status: 400 },
      );
    }

    const eventId = searchParams.get("id");
    if (!eventId) {
      return Response.json(
        { ok: false, error: "CALENDAR_EVENT_ID_REQUIRED" },
        { status: 400 },
      );
    }

    const existing = await calendarServiceGetEventById(eventId, context.workspaceId);
    if (!existing) {
      return Response.json(
        { ok: false, error: "CALENDAR_EVENT_NOT_FOUND" },
        { status: 404 },
      );
    }

    const updated = await updateCalendarEvent(eventId, context.workspaceId, parsed.data);

    if (!updated) {
      return Response.json(
        { ok: false, error: "CALENDAR_EVENT_NOT_FOUND_OR_NOT_EDITABLE" },
        { status: 404 },
      );
    }

    return Response.json({ ok: true, event: updated });
  } catch (error) {
    console.error("UPDATE CALENDAR EVENT ERROR:", error);
    return Response.json(
      { ok: false, error: "CALENDAR_EVENT_UPDATE_FAILED" },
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
    const eventId = searchParams.get("id");

    if (!eventId) {
      return Response.json(
        { ok: false, error: "CALENDAR_EVENT_ID_REQUIRED" },
        { status: 400 },
      );
    }

    await calendarServiceDeleteEvent(eventId, context.workspaceId, context.userId);

    return Response.json({ ok: true });
  } catch (error) {
    console.error("DELETE CALENDAR EVENT ERROR:", error);
    return Response.json(
      { ok: false, error: "CALENDAR_EVENT_DELETE_FAILED" },
      { status: 500 },
    );
  }
}
