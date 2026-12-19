import { getServerContext } from "@/core/context/server-context";
import {
  createPlannedCalendarEntrySchema,
  calendarEntryRangeSchema,
  updateCalendarEntryStatusSchema,
  updatePlannedCalendarEntrySchema,
} from "@/features/calendar/contracts/calendar-entry.schema";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  createPlannedCalendarEntry,
  getCalendarEntries,
  updatePlannedCalendarEntry,
} from "@/features/calendar/repositories/calendar-entries.repository";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const context = await getServerContext(
      searchParams.get("workspaceId") ?? undefined,
    );
    const parsedRange = calendarEntryRangeSchema.safeParse({
      from: searchParams.get("from"),
      to: searchParams.get("to"),
    });

    if (!parsedRange.success) {
      return Response.json(
        {
          ok: false,
          error: "CALENDAR_RANGE_INVALID",
          issues: parsedRange.error.issues,
        },
        { status: 400 },
      );
    }

    const entries = await getCalendarEntries(
      context.workspaceId,
      context.userId,
      parsedRange.data.from,
      parsedRange.data.to,
    );

    return Response.json({ ok: true, entries });
  } catch (error) {
    console.error("GET CALENDAR ENTRIES ERROR:", error);

    return Response.json(
      {
        ok: false,
        error: "CALENDAR_ENTRIES_UNAVAILABLE",
      },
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
    const parsed = createPlannedCalendarEntrySchema.safeParse(body);

    if (!parsed.success) {
      return Response.json(
        {
          ok: false,
          error: "CALENDAR_ENTRY_REQUEST_INVALID",
          issues: parsed.error.issues,
        },
        { status: 400 },
      );
    }

    const entry = await createPlannedCalendarEntry(
      context.workspaceId,
      context.userId,
      parsed.data,
    );

    return Response.json({ ok: true, entry }, { status: 201 });
  } catch (error) {
    console.error("CREATE CALENDAR ENTRY ERROR:", error);
    const isCalendarMissing =
      error instanceof Error && error.message === "CALENDAR_NOT_FOUND";
    return Response.json(
      {
        ok: false,
        error: isCalendarMissing
          ? "CALENDAR_NOT_FOUND"
          : "CALENDAR_ENTRY_CREATE_FAILED",
      },
      { status: isCalendarMissing ? 404 : 500 },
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
    const statusUpdate = updateCalendarEntryStatusSchema.safeParse(body);

    if (statusUpdate.success) {
      const supabase = await createSupabaseServerClient();
      const completedAt = statusUpdate.data.status === "completed"
        ? new Date().toISOString()
        : null;
      const { data, error } = await supabase
        .from("calendar_entries")
        .update({ status: statusUpdate.data.status, completed_at: completedAt })
        .eq("id", statusUpdate.data.entryId)
        .eq("workspace_id", context.workspaceId)
        .eq("entry_type", "planned_action")
        .eq("status", "planned")
        .select("id")
        .maybeSingle();

      if (error) {
        throw error;
      }
      if (!data) {
        return Response.json(
          { ok: false, error: "CALENDAR_ENTRY_NOT_FOUND_OR_NOT_EDITABLE" },
          { status: 404 },
        );
      }

      return Response.json({ ok: true });
    }

    const plannedEntryUpdate = updatePlannedCalendarEntrySchema.safeParse(body);
    if (!plannedEntryUpdate.success) {
      return Response.json(
        { ok: false, error: "CALENDAR_ENTRY_UPDATE_INVALID" },
        { status: 400 },
      );
    }

    const updatedEntry = await updatePlannedCalendarEntry(
      context.workspaceId,
      plannedEntryUpdate.data,
    );
    if (!updatedEntry) {
      return Response.json(
        { ok: false, error: "CALENDAR_ENTRY_NOT_FOUND_OR_NOT_EDITABLE" },
        { status: 404 },
      );
    }

    return Response.json({ ok: true, entry: updatedEntry });
  } catch (error) {
    console.error("UPDATE CALENDAR ENTRY ERROR:", error);
    return Response.json(
      { ok: false, error: "CALENDAR_ENTRY_UPDATE_FAILED" },
      { status: 500 },
    );
  }
}
