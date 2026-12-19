import { createSupabaseServerClient } from "@/lib/supabase/server";

import {
  availabilityRuleDatabaseRowSchema,
  calendarActivityDatabaseRowSchema,
  calendarChangeLogDatabaseRowSchema,
  calendarDatabaseRowSchema,
  calendarEventDatabaseRowSchema,
  calendarMemberDatabaseRowSchema,
  calendarSyncConflictDatabaseRowSchema,
  calendarSyncJobDatabaseRowSchema,
  calendarTaskDatabaseRowSchema,
  eventParticipantDatabaseRowSchema,
  externalCalendarConnectionDatabaseRowSchema,
  planningRecommendationDatabaseRowSchema,
  recurrenceRuleDatabaseRowSchema,
  reminderDatabaseRowSchema,
  taskAssignmentDatabaseRowSchema,
  timeBlockDatabaseRowSchema,
  type AddCalendarMemberInput,
  type AddEventParticipantInput,
  type AssignTaskInput,
  type AvailabilityRuleDatabaseRow,
  type CalendarActivityDatabaseRow,
  type CalendarChangeLogDatabaseRow,
  type CalendarDatabaseRow,
  type CalendarEventDatabaseRow,
  type CalendarMemberDatabaseRow,
  type CalendarSyncConflictDatabaseRow,
  type CalendarSyncJobDatabaseRow,
  type CalendarTaskDatabaseRow,
  type CreateAvailabilityRuleInput,
  type CreateCalendarActivityInput,
  type CreateCalendarEventInput,
  type CreateCalendarInput,
  type CreateCalendarTaskInput,
  type CreateExternalCalendarConnectionInput,
  type CreatePlanningRecommendationInput,
  type CreateRecurrenceExceptionInput,
  type CreateRecurrenceRuleInput,
  type CreateReminderInput,
  type CreateTimeBlockInput,
  type EventParticipantDatabaseRow,
  type ExternalCalendarConnectionDatabaseRow,
  type PlanningRecommendationDatabaseRow,
  type RecurrenceRuleDatabaseRow,
  type ReminderDatabaseRow,
  type TaskAssignmentDatabaseRow,
  type TimeBlockDatabaseRow,
  type UpdateCalendarEventInput,
  type UpdateCalendarInput,
  type UpdateCalendarTaskInput,
} from "../contracts/calendar-domain.contracts";

// ============================================================
// Calendars
// ============================================================

export async function createCalendar(
  workspaceId: string,
  userId: string,
  input: CreateCalendarInput,
): Promise<CalendarDatabaseRow> {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("calendars")
    .insert({
      workspace_id: workspaceId,
      name: input.name,
      description: input.description ?? null,
      calendar_type: input.calendarType,
      owner_type: input.ownerType,
      owner_id: input.ownerId ?? null,
      organization_id: input.organizationId ?? null,
      team_id: input.teamId ?? null,
      timezone: input.timezone,
      visibility: input.visibility,
      status: input.status,
      color: input.color ?? null,
    })
    .select("*")
    .single();

  if (error) throw error;
  return calendarDatabaseRowSchema.parse(data);
}

export async function getCalendars(
  workspaceId: string,
): Promise<CalendarDatabaseRow[]> {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("calendars")
    .select("*")
    .eq("workspace_id", workspaceId)
    .order("created_at", { ascending: false });

  if (error) throw error;
  return calendarDatabaseRowSchema.array().parse(data ?? []);
}

export async function getCalendarById(
  calendarId: string,
  workspaceId: string,
): Promise<CalendarDatabaseRow | null> {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("calendars")
    .select("*")
    .eq("id", calendarId)
    .eq("workspace_id", workspaceId)
    .maybeSingle();

  if (error) throw error;
  if (!data) return null;
  return calendarDatabaseRowSchema.parse(data);
}

export async function updateCalendar(
  calendarId: string,
  workspaceId: string,
  input: UpdateCalendarInput,
): Promise<CalendarDatabaseRow | null> {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("calendars")
    .update({
      name: input.name ?? undefined,
      description: input.description ?? undefined,
      owner_id: input.ownerId ?? undefined,
      organization_id: input.organizationId ?? undefined,
      team_id: input.teamId ?? undefined,
      timezone: input.timezone ?? undefined,
      visibility: input.visibility ?? undefined,
      status: input.status ?? undefined,
      color: input.color ?? undefined,
      updated_at: new Date().toISOString(),
    })
    .eq("id", calendarId)
    .eq("workspace_id", workspaceId)
    .select("*")
    .maybeSingle();

  if (error) throw error;
  if (!data) return null;
  return calendarDatabaseRowSchema.parse(data);
}

export async function deleteCalendar(
  calendarId: string,
  workspaceId: string,
): Promise<void> {
  const supabase = await createSupabaseServerClient();

  const { error } = await supabase
    .from("calendars")
    .delete()
    .eq("id", calendarId)
    .eq("workspace_id", workspaceId);

  if (error) throw error;
}

export async function addCalendarMember(
  input: AddCalendarMemberInput,
): Promise<CalendarMemberDatabaseRow> {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("calendar_members")
    .insert({
      calendar_id: input.calendarId,
      user_id: input.userId,
      role: input.role,
      permission_level: input.permissionLevel,
    })
    .select("*")
    .single();

  if (error) throw error;
  return calendarMemberDatabaseRowSchema.parse(data);
}

export async function getCalendarMembers(
  calendarId: string,
): Promise<CalendarMemberDatabaseRow[]> {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("calendar_members")
    .select("*")
    .eq("calendar_id", calendarId)
    .order("joined_at", { ascending: true });

  if (error) throw error;
  return calendarMemberDatabaseRowSchema.array().parse(data ?? []);
}

export async function removeCalendarMember(
  calendarId: string,
  userId: string,
): Promise<void> {
  const supabase = await createSupabaseServerClient();

  const { error } = await supabase
    .from("calendar_members")
    .delete()
    .eq("calendar_id", calendarId)
    .eq("user_id", userId);

  if (error) throw error;
}

// ============================================================
// Calendar Events
// ============================================================

export async function createCalendarEvent(
  workspaceId: string,
  userId: string,
  input: CreateCalendarEventInput,
): Promise<CalendarEventDatabaseRow> {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("calendar_events")
    .insert({
      calendar_id: input.calendarId,
      title: input.title,
      description: input.description ?? null,
      event_type: input.eventType,
      start_at: input.startAt,
      end_at: input.endAt,
      timezone: input.timezone,
      all_day: input.allDay ?? false,
      location: input.location ?? null,
      organizer_id: input.organizerId ?? null,
      status: input.status,
      recurrence_rule_id: input.recurrenceRuleId ?? null,
      source_domain: input.sourceDomain ?? null,
      source_entity_type: input.sourceEntityType ?? null,
      source_entity_id: input.sourceEntityId ?? null,
      external_source_id: input.externalSourceId ?? null,
      created_by: userId,
    })
    .select("*")
    .single();

  if (error) throw error;
  return calendarEventDatabaseRowSchema.parse(data);
}

export async function getCalendarEvents(
  workspaceId: string,
  filters?: {
    calendarIds?: string[];
    startFrom?: string;
    endTo?: string;
    eventTypes?: string[];
    statuses?: string[];
  },
): Promise<CalendarEventDatabaseRow[]> {
  const supabase = await createSupabaseServerClient();

  let query = supabase
    .from("calendar_events")
    .select("*")
    .eq("workspace_id", workspaceId);

  if (filters?.calendarIds?.length) {
    query = query.in("calendar_id", filters.calendarIds);
  }
  if (filters?.startFrom) {
    query = query.gte("start_at", filters.startFrom);
  }
  if (filters?.endTo) {
    query = query.lte("end_at", filters.endTo);
  }
  if (filters?.eventTypes?.length) {
    query = query.in("event_type", filters.eventTypes);
  }
  if (filters?.statuses?.length) {
    query = query.in("status", filters.statuses);
  }

  query = query.order("start_at", { ascending: true });

  const { data, error } = await query;

  if (error) throw error;
  return calendarEventDatabaseRowSchema.array().parse(data ?? []);
}

export async function getCalendarEventById(
  eventId: string,
  workspaceId: string,
): Promise<CalendarEventDatabaseRow | null> {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("calendar_events")
    .select("*")
    .eq("id", eventId)
    .eq("workspace_id", workspaceId)
    .maybeSingle();

  if (error) throw error;
  if (!data) return null;
  return calendarEventDatabaseRowSchema.parse(data);
}

export async function updateCalendarEvent(
  eventId: string,
  workspaceId: string,
  input: UpdateCalendarEventInput,
): Promise<CalendarEventDatabaseRow | null> {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("calendar_events")
    .update({
      ...(input.title !== undefined && { title: input.title }),
      ...(input.description !== undefined && { description: input.description }),
      ...(input.eventType !== undefined && { event_type: input.eventType }),
      ...(input.startAt !== undefined && { start_at: input.startAt }),
      ...(input.endAt !== undefined && { end_at: input.endAt }),
      ...(input.timezone !== undefined && { timezone: input.timezone }),
      ...(input.allDay !== undefined && { all_day: input.allDay }),
      ...(input.location !== undefined && { location: input.location }),
      ...(input.organizerId !== undefined && { organizer_id: input.organizerId }),
      ...(input.status !== undefined && { status: input.status }),
      ...(input.recurrenceRuleId !== undefined && {
        recurrence_rule_id: input.recurrenceRuleId,
      }),
      ...(input.sourceDomain !== undefined && {
        source_domain: input.sourceDomain,
      }),
      ...(input.sourceEntityType !== undefined && {
        source_entity_type: input.sourceEntityType,
      }),
      ...(input.sourceEntityId !== undefined && {
        source_entity_id: input.sourceEntityId,
      }),
      ...(input.externalSourceId !== undefined && {
        external_source_id: input.externalSourceId,
      }),
      updated_at: new Date().toISOString(),
    })
    .eq("id", eventId)
    .eq("workspace_id", workspaceId)
    .select("*")
    .maybeSingle();

  if (error) throw error;
  if (!data) return null;
  return calendarEventDatabaseRowSchema.parse(data);
}

export async function deleteCalendarEvent(
  eventId: string,
  workspaceId: string,
): Promise<void> {
  const supabase = await createSupabaseServerClient();

  const { error } = await supabase
    .from("calendar_events")
    .delete()
    .eq("id", eventId)
    .eq("workspace_id", workspaceId);

  if (error) throw error;
}

export async function addEventParticipant(
  input: AddEventParticipantInput,
): Promise<EventParticipantDatabaseRow> {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("calendar_event_participants")
    .insert({
      event_id: input.eventId,
      user_id: input.userId ?? null,
      email: input.email ?? null,
      name: input.name ?? null,
      role: input.role,
      response_status: "pending",
    })
    .select("*")
    .single();

  if (error) throw error;
  return eventParticipantDatabaseRowSchema.parse(data);
}

export async function getEventParticipants(
  eventId: string,
): Promise<EventParticipantDatabaseRow[]> {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("calendar_event_participants")
    .select("*")
    .eq("event_id", eventId);

  if (error) throw error;
  return eventParticipantDatabaseRowSchema.array().parse(data ?? []);
}

// ============================================================
// Calendar Tasks
// ============================================================

export async function createCalendarTask(
  workspaceId: string,
  userId: string,
  input: CreateCalendarTaskInput,
): Promise<CalendarTaskDatabaseRow> {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("calendar_tasks")
    .insert({
      calendar_id: input.calendarId ?? null,
      title: input.title,
      description: input.description ?? null,
      priority: input.priority,
      status: input.status,
      start_at: input.startAt ?? null,
      due_at: input.dueAt ?? null,
      estimated_duration: input.estimatedDuration ?? null,
      timezone: input.timezone ?? null,
      parent_task_id: input.parentTaskId ?? null,
      recurrence_rule_id: input.recurrenceRuleId ?? null,
      source_domain: input.sourceDomain ?? null,
      source_entity_type: input.sourceEntityType ?? null,
      source_entity_id: input.sourceEntityId ?? null,
      created_by: userId,
    })
    .select("*")
    .single();

  if (error) throw error;
  return calendarTaskDatabaseRowSchema.parse(data);
}

export async function getCalendarTasks(
  workspaceId: string,
  filters?: {
    calendarIds?: string[];
    statuses?: string[];
    priorities?: string[];
    dueFrom?: string;
    dueTo?: string;
  },
): Promise<CalendarTaskDatabaseRow[]> {
  const supabase = await createSupabaseServerClient();

  let query = supabase
    .from("calendar_tasks")
    .select("*")
    .eq("workspace_id", workspaceId);

  if (filters?.calendarIds?.length) {
    query = query.in("calendar_id", filters.calendarIds);
  }
  if (filters?.statuses?.length) {
    query = query.in("status", filters.statuses);
  }
  if (filters?.priorities?.length) {
    query = query.in("priority", filters.priorities);
  }
  if (filters?.dueFrom) {
    query = query.gte("due_at", filters.dueFrom);
  }
  if (filters?.dueTo) {
    query = query.lte("due_at", filters.dueTo);
  }

  query = query.order("due_at", { ascending: true });

  const { data, error } = await query;

  if (error) throw error;
  return calendarTaskDatabaseRowSchema.array().parse(data ?? []);
}

export async function getCalendarTaskById(
  taskId: string,
  workspaceId: string,
): Promise<CalendarTaskDatabaseRow | null> {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("calendar_tasks")
    .select("*")
    .eq("id", taskId)
    .eq("workspace_id", workspaceId)
    .maybeSingle();

  if (error) throw error;
  if (!data) return null;
  return calendarTaskDatabaseRowSchema.parse(data);
}

export async function updateCalendarTask(
  taskId: string,
  workspaceId: string,
  input: UpdateCalendarTaskInput,
): Promise<CalendarTaskDatabaseRow | null> {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("calendar_tasks")
    .update({
      ...(input.title !== undefined && { title: input.title }),
      ...(input.description !== undefined && { description: input.description }),
      ...(input.priority !== undefined && { priority: input.priority }),
      ...(input.status !== undefined && { status: input.status }),
      ...(input.startAt !== undefined && { start_at: input.startAt }),
      ...(input.dueAt !== undefined && { due_at: input.dueAt }),
      ...(input.estimatedDuration !== undefined && {
        estimated_duration: input.estimatedDuration,
      }),
      ...(input.timezone !== undefined && { timezone: input.timezone }),
      ...(input.parentTaskId !== undefined && {
        parent_task_id: input.parentTaskId,
      }),
      ...(input.recurrenceRuleId !== undefined && {
        recurrence_rule_id: input.recurrenceRuleId,
      }),
      ...(input.sourceDomain !== undefined && {
        source_domain: input.sourceDomain,
      }),
      ...(input.sourceEntityType !== undefined && {
        source_entity_type: input.sourceEntityType,
      }),
      ...(input.sourceEntityId !== undefined && {
        source_entity_id: input.sourceEntityId,
      }),
      updated_at: new Date().toISOString(),
    })
    .eq("id", taskId)
    .eq("workspace_id", workspaceId)
    .select("*")
    .maybeSingle();

  if (error) throw error;
  if (!data) return null;
  return calendarTaskDatabaseRowSchema.parse(data);
}

export async function deleteCalendarTask(
  taskId: string,
  workspaceId: string,
): Promise<void> {
  const supabase = await createSupabaseServerClient();

  const { error } = await supabase
    .from("calendar_tasks")
    .delete()
    .eq("id", taskId)
    .eq("workspace_id", workspaceId);

  if (error) throw error;
}

export async function assignTask(
  input: AssignTaskInput,
): Promise<TaskAssignmentDatabaseRow> {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("calendar_task_assignments")
    .insert({
      task_id: input.taskId,
      user_id: input.userId,
      role: input.role,
      assigned_by: input.assignedBy ?? null,
    })
    .select("*")
    .single();

  if (error) throw error;
  return taskAssignmentDatabaseRowSchema.parse(data);
}

export async function getTaskAssignments(
  taskId: string,
): Promise<TaskAssignmentDatabaseRow[]> {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("calendar_task_assignments")
    .select("*")
    .eq("task_id", taskId)
    .order("assigned_at", { ascending: true });

  if (error) throw error;
  return taskAssignmentDatabaseRowSchema.array().parse(data ?? []);
}

// ============================================================
// Calendar Activities
// ============================================================

export async function createCalendarActivity(
  workspaceId: string,
  input: CreateCalendarActivityInput,
): Promise<CalendarActivityDatabaseRow> {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("calendar_activities")
    .insert({
      title: input.title,
      description: input.description ?? null,
      activity_type: input.activityType,
      status: "planned",
      priority: input.priority,
      source_domain: input.sourceDomain ?? null,
      source_entity_type: input.sourceEntityType ?? null,
      source_entity_id: input.sourceEntityId ?? null,
      calendar_id: input.calendarId ?? null,
      owner_id: input.ownerId ?? null,
      organization_id: input.organizationId ?? null,
      workspace_id: workspaceId,
    })
    .select("*")
    .single();

  if (error) throw error;
  return calendarActivityDatabaseRowSchema.parse(data);
}

export async function getCalendarActivities(
  workspaceId: string,
  filters?: {
    sourceDomain?: string[];
    statuses?: string[];
  },
): Promise<CalendarActivityDatabaseRow[]> {
  const supabase = await createSupabaseServerClient();

  let query = supabase
    .from("calendar_activities")
    .select("*")
    .eq("workspace_id", workspaceId);

  if (filters?.sourceDomain?.length) {
    query = query.in("source_domain", filters.sourceDomain);
  }
  if (filters?.statuses?.length) {
    query = query.in("status", filters.statuses);
  }

  query = query.order("created_at", { ascending: true });

  const { data, error } = await query;

  if (error) throw error;
  return calendarActivityDatabaseRowSchema.array().parse(data ?? []);
}

// ============================================================
// Recurrence Rules
// ============================================================

export async function createRecurrenceRule(
  input: CreateRecurrenceRuleInput,
): Promise<RecurrenceRuleDatabaseRow> {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("recurrence_series")
    .insert({
      frequency: input.frequency,
      interval: input.interval,
      week_days: input.weekDays ?? null,
      month_days: input.monthDays ?? null,
      until: input.until ?? null,
      count: input.count ?? null,
      timezone: input.timezone,
    })
    .select("*")
    .single();

  if (error) throw error;
  return recurrenceRuleDatabaseRowSchema.parse(data);
}

export async function createRecurrenceException(
  input: CreateRecurrenceExceptionInput,
): Promise<RecurrenceRuleDatabaseRow> {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("recurrence_exceptions")
    .insert({
      recurrence_rule_id: input.recurrenceRuleId,
      occurrence_date: input.occurrenceDate,
      exception_type: input.exceptionType,
      modified_start_at: input.modifiedStartAt ?? null,
      modified_end_at: input.modifiedEndAt ?? null,
      modified_title: input.modifiedTitle ?? null,
      modified_location: input.modifiedLocation ?? null,
    })
    .select("*")
    .single();

  if (error) throw error;
  return recurrenceRuleDatabaseRowSchema.parse(data);
}

// ============================================================
// Reminders
// ============================================================

export async function createReminder(
  workspaceId: string,
  input: CreateReminderInput,
): Promise<ReminderDatabaseRow> {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("reminders")
    .insert({
      target_type: input.targetType,
      target_id: input.targetId,
      trigger_at: input.triggerAt,
      notification_channel: input.notificationChannel,
      status: "pending",
    })
    .select("*")
    .single();

  if (error) throw error;
  return reminderDatabaseRowSchema.parse(data);
}

export async function getReminders(
  workspaceId: string,
  filters?: {
    targetType?: "event" | "task";
    statuses?: string[];
    from?: string;
    to?: string;
  },
): Promise<ReminderDatabaseRow[]> {
  const supabase = await createSupabaseServerClient();

  let query = supabase
    .from("reminders")
    .select("*")
    .eq("workspace_id", workspaceId);

  if (filters?.targetType) {
    query = query.eq("target_type", filters.targetType);
  }
  if (filters?.statuses?.length) {
    query = query.in("status", filters.statuses);
  }
  if (filters?.from) {
    query = query.gte("trigger_at", filters.from);
  }
  if (filters?.to) {
    query = query.lte("trigger_at", filters.to);
  }

  query = query.order("trigger_at", { ascending: true });

  const { data, error } = await query;

  if (error) throw error;
  return reminderDatabaseRowSchema.array().parse(data ?? []);
}

export async function updateReminderStatus(
  reminderId: string,
  status: ReminderDatabaseRow["status"],
): Promise<void> {
  const supabase = await createSupabaseServerClient();

  const { error } = await supabase
    .from("reminders")
    .update({ status })
    .eq("id", reminderId);

  if (error) throw error;
}

// ============================================================
// Availability Rules
// ============================================================

export async function createAvailabilityRule(
  workspaceId: string,
  input: CreateAvailabilityRuleInput,
): Promise<AvailabilityRuleDatabaseRow> {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("availability_rules")
    .insert({
      calendar_id: input.calendarId,
      day_of_week: input.dayOfWeek,
      start_time: input.startTime,
      end_time: input.endTime,
      is_available: input.isAvailable,
      timezone: input.timezone,
    })
    .select("*")
    .single();

  if (error) throw error;
  return availabilityRuleDatabaseRowSchema.parse(data);
}

export async function getAvailabilityRules(
  calendarId: string,
): Promise<AvailabilityRuleDatabaseRow[]> {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("availability_rules")
    .select("*")
    .eq("calendar_id", calendarId)
    .order("day_of_week", { ascending: true });

  if (error) throw error;
  return availabilityRuleDatabaseRowSchema.array().parse(data ?? []);
}

// ============================================================
// Time Blocks
// ============================================================

export async function createTimeBlock(
  workspaceId: string,
  input: CreateTimeBlockInput,
): Promise<TimeBlockDatabaseRow> {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("time_blocks")
    .insert({
      calendar_id: input.calendarId,
      title: input.title,
      start_at: input.startAt,
      end_at: input.endAt,
      timezone: input.timezone,
      is_available: input.isAvailable,
    })
    .select("*")
    .single();

  if (error) throw error;
  return timeBlockDatabaseRowSchema.parse(data);
}

export async function getTimeBlocks(
  calendarId: string,
): Promise<TimeBlockDatabaseRow[]> {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("time_blocks")
    .select("*")
    .eq("calendar_id", calendarId)
    .order("start_at", { ascending: true });

  if (error) throw error;
  return timeBlockDatabaseRowSchema.array().parse(data ?? []);
}

// ============================================================
// External Calendar Connections
// ============================================================

export async function createExternalCalendarConnection(
  workspaceId: string,
  input: CreateExternalCalendarConnectionInput,
): Promise<ExternalCalendarConnectionDatabaseRow> {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("external_calendar_connections")
    .insert({
      provider: input.provider,
      owner_type: input.ownerType,
      owner_id: input.ownerId ?? null,
      organization_id: input.organizationId ?? null,
      external_account_reference: input.externalAccountReference ?? null,
      permissions: input.permissions,
      sync_direction: input.syncDirection,
      connection_status: "disconnected",
      workspace_id: workspaceId,
    })
    .select("*")
    .single();

  if (error) throw error;
  return externalCalendarConnectionDatabaseRowSchema.parse(data);
}

export async function getExternalCalendarConnections(
  workspaceId: string,
): Promise<ExternalCalendarConnectionDatabaseRow[]> {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("external_calendar_connections")
    .select("*")
    .eq("workspace_id", workspaceId)
    .order("created_at", { ascending: true });

  if (error) throw error;
  return externalCalendarConnectionDatabaseRowSchema.array().parse(data ?? []);
}

// ============================================================
// Planning Recommendations (Smart Activity Plan)
// ============================================================

export async function createPlanningRecommendation(
  workspaceId: string,
  input: CreatePlanningRecommendationInput,
): Promise<PlanningRecommendationDatabaseRow> {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("planning_recommendations")
    .insert({
      workspace_id: workspaceId,
      title: input.title,
      description: input.description ?? null,
      objectives: input.objectives,
      recommended_activities: input.recommendedActivities,
      priority_assessment: input.priorityAssessment ?? null,
      responsible_participants: input.responsibleParticipants,
      suggested_schedule: input.suggestedSchedule,
      dependencies: input.dependencies,
      reminder_plan: input.reminderPlan,
      conflict_analysis: input.conflictAnalysis ?? null,
      workload_analysis: input.workloadAnalysis ?? null,
      deadline_risks: input.deadlineRisks ?? null,
      optimization_recommendations: input.optimizationRecommendations ?? null,
      assumptions_and_constraints: input.assumptionsAndConstraints,
      approval_status: input.approvalStatus,
    })
    .select("*")
    .single();

  if (error) throw error;
  return planningRecommendationDatabaseRowSchema.parse(data);
}

export async function getPlanningRecommendations(
  workspaceId: string,
): Promise<PlanningRecommendationDatabaseRow[]> {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("planning_recommendations")
    .select("*")
    .eq("workspace_id", workspaceId)
    .order("created_at", { ascending: false });

  if (error) throw error;
  return planningRecommendationDatabaseRowSchema.array().parse(data ?? []);
}

export async function updatePlanningRecommendationApproval(
  recommendationId: string,
  workspaceId: string,
  approvalStatus: PlanningRecommendationDatabaseRow["approval_status"],
): Promise<PlanningRecommendationDatabaseRow | null> {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("planning_recommendations")
    .update({
      approval_status: approvalStatus,
      updated_at: new Date().toISOString(),
    })
    .eq("id", recommendationId)
    .eq("workspace_id", workspaceId)
    .select("*")
    .maybeSingle();

  if (error) throw error;
  if (!data) return null;
  return planningRecommendationDatabaseRowSchema.parse(data);
}

// ============================================================
// Change Log
// ============================================================

export async function writeCalendarChangeLog(
  workspaceId: string,
  resourceType: string,
  resourceId: string,
  action: string,
  actorId: string | null,
  previousValues: Record<string, unknown> | null,
  newValues: Record<string, unknown> | null,
  metadata: Record<string, unknown> | null,
): Promise<CalendarChangeLogDatabaseRow> {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("calendar_change_log")
    .insert({
      workspace_id: workspaceId,
      resource_type: resourceType,
      resource_id: resourceId,
      action: action,
      actor_id: actorId ?? null,
      previous_values: previousValues ?? null,
      new_values: newValues ?? null,
      metadata: metadata ?? null,
    })
    .select("*")
    .single();

  if (error) throw error;
  return calendarChangeLogDatabaseRowSchema.parse(data);
}

export async function getCalendarChangeLog(
  workspaceId: string,
  resourceType?: string,
  resourceId?: string,
): Promise<CalendarChangeLogDatabaseRow[]> {
  const supabase = await createSupabaseServerClient();

  let query = supabase
    .from("calendar_change_log")
    .select("*")
    .eq("workspace_id", workspaceId)
    .order("created_at", { ascending: false });

  if (resourceType) {
    query = query.eq("resource_type", resourceType);
  }
  if (resourceId) {
    query = query.eq("resource_id", resourceId);
  }

  const { data, error } = await query;

  if (error) throw error;
  return calendarChangeLogDatabaseRowSchema.array().parse(data ?? []);
}

// ============================================================
// Sync Jobs & Conflicts
// ============================================================

export async function createCalendarSyncJob(
  connectionId: string,
  provider: string,
  syncDirection: string,
): Promise<CalendarSyncJobDatabaseRow> {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("calendar_sync_jobs")
    .insert({
      connection_id: connectionId,
      provider: provider,
      sync_direction: syncDirection,
      status: "pending",
      records_processed: 0,
      records_created: 0,
      records_updated: 0,
      records_deleted: 0,
    })
    .select("*")
    .single();

  if (error) throw error;
  return calendarSyncJobDatabaseRowSchema.parse(data);
}

export async function updateCalendarSyncJob(
  jobId: string,
  updates: Partial<{
    status: CalendarSyncJobDatabaseRow["status"];
    recordsProcessed: number;
    recordsCreated: number;
    recordsUpdated: number;
    recordsDeleted: number;
    errorMessage: string | null;
    startedAt: string | null;
    completedAt: string | null;
  }>,
): Promise<void> {
  const supabase = await createSupabaseServerClient();

  const { error } = await supabase
    .from("calendar_sync_jobs")
    .update({
      ...(updates.status !== undefined && { status: updates.status }),
      ...(updates.recordsProcessed !== undefined && {
        records_processed: updates.recordsProcessed,
      }),
      ...(updates.recordsCreated !== undefined && {
        records_created: updates.recordsCreated,
      }),
      ...(updates.recordsUpdated !== undefined && {
        records_updated: updates.recordsUpdated,
      }),
      ...(updates.recordsDeleted !== undefined && {
        records_deleted: updates.recordsDeleted,
      }),
      ...(updates.errorMessage !== undefined && {
        error_message: updates.errorMessage,
      }),
      ...(updates.startedAt !== undefined && { started_at: updates.startedAt }),
      ...(updates.completedAt !== undefined && {
        completed_at: updates.completedAt,
      }),
    })
    .eq("id", jobId);

  if (error) throw error;
}

export async function recordCalendarSyncConflict(
  syncJobId: string,
  internalId: string | null,
  externalId: string | null,
  field: string,
  internalValue: string | null,
  externalValue: string | null,
): Promise<CalendarSyncConflictDatabaseRow> {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("calendar_sync_conflicts")
    .insert({
      sync_job_id: syncJobId,
      internal_id: internalId ?? null,
      external_id: externalId ?? null,
      field: field,
      internal_value: internalValue ?? null,
      external_value: externalValue ?? null,
    })
    .select("*")
    .single();

  if (error) throw error;
  return calendarSyncConflictDatabaseRowSchema.parse(data);
}
