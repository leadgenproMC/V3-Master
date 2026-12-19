import { getServerContext } from "@/core/context/server-context";
import {
  createCalendarTaskSchema,
  updateCalendarTaskSchema,
} from "@/features/calendar/contracts/calendar-domain.contracts";
import {
  calendarServiceCreateTask,
  calendarServiceDeleteTask,
  calendarServiceGetTasks,
  calendarServiceGetTaskById,
} from "@/features/calendar/services/calendar-domain.service";
import { updateCalendarTask } from "@/features/calendar/repositories/calendar-domain.repository";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const context = await getServerContext(
      searchParams.get("workspaceId") ?? undefined,
    );

    const filters = {
      calendarIds: searchParams.getAll("calendarIds"),
      statuses: searchParams.getAll("statuses"),
      priorities: searchParams.getAll("priorities"),
      dueFrom: searchParams.get("dueFrom") ?? undefined,
      dueTo: searchParams.get("dueTo") ?? undefined,
    };

    const tasks = await calendarServiceGetTasks(context.workspaceId, filters);

    return Response.json({ ok: true, tasks });
  } catch (error) {
    console.error("GET CALENDAR TASKS ERROR:", error);
    return Response.json(
      { ok: false, error: "CALENDAR_TASKS_UNAVAILABLE" },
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
    const parsed = createCalendarTaskSchema.safeParse(body);

    if (!parsed.success) {
      return Response.json(
        { ok: false, error: "CALENDAR_TASK_REQUEST_INVALID", issues: parsed.error.issues },
        { status: 400 },
      );
    }

    const task = await calendarServiceCreateTask(
      context.workspaceId,
      context.userId,
      parsed.data,
    );

    return Response.json({ ok: true, task }, { status: 201 });
  } catch (error) {
    console.error("CREATE CALENDAR TASK ERROR:", error);
    return Response.json(
      { ok: false, error: "CALENDAR_TASK_CREATE_FAILED" },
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
    const parsed = updateCalendarTaskSchema.safeParse(body);

    if (!parsed.success) {
      return Response.json(
        { ok: false, error: "CALENDAR_TASK_UPDATE_INVALID", issues: parsed.error.issues },
        { status: 400 },
      );
    }

    const taskId = searchParams.get("id");
    if (!taskId) {
      return Response.json(
        { ok: false, error: "CALENDAR_TASK_ID_REQUIRED" },
        { status: 400 },
      );
    }

    const existing = await calendarServiceGetTaskById(taskId, context.workspaceId);
    if (!existing) {
      return Response.json(
        { ok: false, error: "CALENDAR_TASK_NOT_FOUND" },
        { status: 404 },
      );
    }

    const updated = await updateCalendarTask(taskId, context.workspaceId, parsed.data);

    if (!updated) {
      return Response.json(
        { ok: false, error: "CALENDAR_TASK_NOT_FOUND_OR_NOT_EDITABLE" },
        { status: 404 },
      );
    }

    return Response.json({ ok: true, task: updated });
  } catch (error) {
    console.error("UPDATE CALENDAR TASK ERROR:", error);
    return Response.json(
      { ok: false, error: "CALENDAR_TASK_UPDATE_FAILED" },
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
    const taskId = searchParams.get("id");

    if (!taskId) {
      return Response.json(
        { ok: false, error: "CALENDAR_TASK_ID_REQUIRED" },
        { status: 400 },
      );
    }

    await calendarServiceDeleteTask(taskId, context.workspaceId, context.userId);

    return Response.json({ ok: true });
  } catch (error) {
    console.error("DELETE CALENDAR TASK ERROR:", error);
    return Response.json(
      { ok: false, error: "CALENDAR_TASK_DELETE_FAILED" },
      { status: 500 },
    );
  }
}
