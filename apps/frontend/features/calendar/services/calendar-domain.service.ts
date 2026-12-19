import {
  createCalendar,
  createCalendarActivity,
  createCalendarEvent,
  createCalendarTask,
  createExternalCalendarConnection,
  createPlanningRecommendation,
  createRecurrenceRule,
  createReminder,
  deleteCalendar,
  deleteCalendarEvent,
  deleteCalendarTask,
  getCalendarActivities,
  getCalendarById,
  getCalendarEventById,
  getCalendarEvents,
  getCalendarTaskById,
  getCalendarTasks,
  getCalendars,
  getReminders,
  writeCalendarChangeLog,
} from "@/features/calendar/repositories/calendar-domain.repository";

import {
  type CreateCalendarActivityInput,
  type CreateCalendarEventInput,
  type CreateCalendarInput,
  type CreateCalendarTaskInput,
  type CreateExternalCalendarConnectionInput,
  type CreatePlanningRecommendationInput,
  type CreateRecurrenceRuleInput,
  type CreateReminderInput,
} from "@/features/calendar/contracts/calendar-domain.contracts";

// ============================================================
// Calendar Services
// ============================================================

export async function calendarServiceCreateCalendar(
  workspaceId: string,
  userId: string,
  input: CreateCalendarInput,
) {
  const calendar = await createCalendar(workspaceId, userId, input);

  await writeCalendarChangeLog(
    workspaceId,
    "calendar",
    calendar.id,
    "create",
    userId,
    null,
    {
      name: calendar.name,
      calendar_type: calendar.calendar_type,
      visibility: calendar.visibility,
    },
    null,
  );

  return calendar;
}

export async function calendarServiceGetCalendars(workspaceId: string) {
  return getCalendars(workspaceId);
}

export async function calendarServiceGetCalendarById(
  calendarId: string,
  workspaceId: string,
) {
  return getCalendarById(calendarId, workspaceId);
}

export async function calendarServiceDeleteCalendar(
  calendarId: string,
  workspaceId: string,
  userId: string,
) {
  await writeCalendarChangeLog(
    workspaceId,
    "calendar",
    calendarId,
    "delete",
    userId,
    null,
    null,
    null,
  );

  return deleteCalendar(calendarId, workspaceId);
}

// ============================================================
// Event Services
// ============================================================

export async function calendarServiceCreateEvent(
  workspaceId: string,
  userId: string,
  input: CreateCalendarEventInput,
) {
  const event = await createCalendarEvent(workspaceId, userId, input);

  await writeCalendarChangeLog(
    workspaceId,
    "event",
    event.id,
    "create",
    userId,
    null,
    {
      title: event.title,
      start_at: event.start_at,
      end_at: event.end_at,
      status: event.status,
    },
    null,
  );

  return event;
}

export async function calendarServiceGetEvents(
  workspaceId: string,
  filters?: {
    calendarIds?: string[];
    startFrom?: string;
    endTo?: string;
    eventTypes?: string[];
    statuses?: string[];
  },
) {
  return getCalendarEvents(workspaceId, filters);
}

export async function calendarServiceGetEventById(
  eventId: string,
  workspaceId: string,
) {
  return getCalendarEventById(eventId, workspaceId);
}

export async function calendarServiceDeleteEvent(
  eventId: string,
  workspaceId: string,
  userId: string,
) {
  await writeCalendarChangeLog(
    workspaceId,
    "event",
    eventId,
    "delete",
    userId,
    null,
    null,
    null,
  );

  return deleteCalendarEvent(eventId, workspaceId);
}

// ============================================================
// Task Services
// ============================================================

export async function calendarServiceCreateTask(
  workspaceId: string,
  userId: string,
  input: CreateCalendarTaskInput,
) {
  const task = await createCalendarTask(workspaceId, userId, input);

  await writeCalendarChangeLog(
    workspaceId,
    "task",
    task.id,
    "create",
    userId,
    null,
    {
      title: task.title,
      status: task.status,
      priority: task.priority,
      due_at: task.due_at,
    },
    null,
  );

  return task;
}

export async function calendarServiceGetTasks(
  workspaceId: string,
  filters?: {
    calendarIds?: string[];
    statuses?: string[];
    priorities?: string[];
    dueFrom?: string;
    dueTo?: string;
  },
) {
  return getCalendarTasks(workspaceId, filters);
}

export async function calendarServiceGetTaskById(
  taskId: string,
  workspaceId: string,
) {
  return getCalendarTaskById(taskId, workspaceId);
}

export async function calendarServiceDeleteTask(
  taskId: string,
  workspaceId: string,
  userId: string,
) {
  await writeCalendarChangeLog(
    workspaceId,
    "task",
    taskId,
    "delete",
    userId,
    null,
    null,
    null,
  );

  return deleteCalendarTask(taskId, workspaceId);
}

// ============================================================
// Activity Services
// ============================================================

export async function calendarServiceCreateActivity(
  workspaceId: string,
  input: CreateCalendarActivityInput,
) {
  return createCalendarActivity(workspaceId, input);
}

export async function calendarServiceGetActivities(
  workspaceId: string,
  filters?: {
    sourceDomain?: string[];
    statuses?: string[];
  },
) {
  return getCalendarActivities(workspaceId, filters);
}

// ============================================================
// Reminder Services
// ============================================================

export async function calendarServiceCreateReminder(
  workspaceId: string,
  input: CreateReminderInput,
) {
  return createReminder(workspaceId, input);
}

export async function calendarServiceGetReminders(
  workspaceId: string,
  filters?: {
    targetType?: "event" | "task";
    statuses?: string[];
    from?: string;
    to?: string;
  },
) {
  return getReminders(workspaceId, filters);
}

// ============================================================
// Recurrence Services
// ============================================================

export async function calendarServiceCreateRecurrenceRule(
  input: CreateRecurrenceRuleInput,
) {
  return createRecurrenceRule(input);
}

// ============================================================
// External Calendar Connection Services
// ============================================================

export async function calendarServiceCreateExternalConnection(
  workspaceId: string,
  input: CreateExternalCalendarConnectionInput,
) {
  return createExternalCalendarConnection(workspaceId, input);
}

// ============================================================
// Planning Recommendation (Smart Activity Plan) Services
// ============================================================

export async function calendarServiceCreatePlanningRecommendation(
  workspaceId: string,
  input: CreatePlanningRecommendationInput,
) {
  return createPlanningRecommendation(workspaceId, input);
}
