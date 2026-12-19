import { createSupabaseServerClient } from "@/lib/supabase/server";

import {
  calendarEntryDatabaseRowSchema,
  createPlannedCalendarEntrySchema,
  updatePlannedCalendarEntrySchema,
  calendarAgendaEntrySchema,
  calendarAgendaEntryDatabaseRowSchema,
  type CalendarAgendaEntry,
  type CalendarEntryDatabaseRow,
  type CalendarEntry,
} from "../contracts/calendar-entry.schema";
import type { z } from "zod";

function mapCalendarEntry(
  row: CalendarEntryDatabaseRow,
  canEdit: boolean,
): CalendarEntry {
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    calendarId: row.calendar_id,
    createdBy: row.created_by,
    entryType: row.entry_type,
    status: row.status,
    title: row.title,
    description: row.description,
    scheduledAt: row.scheduled_at,
    dueAt: row.due_at,
    occurredAt: row.occurred_at,
    completedAt: row.completed_at,
    sourceDomain: row.source_domain,
    sourceId: row.source_id,
    sourceEventKey: row.source_event_key,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    canEdit,
  };
}

export type CreatePlannedCalendarEntryInput = z.infer<
  typeof createPlannedCalendarEntrySchema
>;

export type UpdatePlannedCalendarEntryInput = z.infer<
  typeof updatePlannedCalendarEntrySchema
>;

export async function createPlannedCalendarEntry(
  workspaceId: string,
  userId: string,
  input: CreatePlannedCalendarEntryInput,
): Promise<CalendarEntry> {
  const supabase = await createSupabaseServerClient();
  const { data: calendar, error: calendarError } = await supabase
    .from("calendars")
    .select("id")
    .eq("workspace_id", workspaceId)
    .eq("owner_user_id", userId)
    .single();

  if (calendarError || !calendar) {
    throw new Error("CALENDAR_NOT_FOUND");
  }

  const { data, error } = await supabase
    .from("calendar_entries")
    .insert({
      workspace_id: workspaceId,
      calendar_id: calendar.id,
      created_by: userId,
      entry_type: "planned_action",
      status: "planned",
      title: input.title,
      description: input.description ?? null,
      scheduled_at: input.scheduledAt ?? null,
      due_at: input.dueAt ?? null,
    })
    .select("*")
    .single();

  if (error) {
    throw error;
  }

  const row = calendarEntryDatabaseRowSchema.parse(data);
  return mapCalendarEntry(row, true);
}

export async function updatePlannedCalendarEntry(
  workspaceId: string,
  input: UpdatePlannedCalendarEntryInput,
): Promise<CalendarEntry | null> {
  const supabase = await createSupabaseServerClient();
  const { entryId, ...values } = input;
  const { data, error } = await supabase
    .from("calendar_entries")
    .update({
      title: values.title,
      description: values.description ?? null,
      scheduled_at: values.scheduledAt ?? null,
      due_at: values.dueAt ?? null,
    })
    .eq("id", entryId)
    .eq("workspace_id", workspaceId)
    .eq("entry_type", "planned_action")
    .eq("status", "planned")
    .select("*")
    .maybeSingle();

  if (error) {
    throw error;
  }
  if (!data) {
    return null;
  }

  return mapCalendarEntry(calendarEntryDatabaseRowSchema.parse(data), true);
}

export async function recordCampaignTestExecution(
  workspaceId: string,
  userId: string,
  campaignId: string,
): Promise<void> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("record_campaign_test_execution", {
    p_campaign_id: campaignId,
    p_workspace_id: workspaceId,
    p_user_id: userId,
  });

  if (error) {
    throw error;
  }
}

export async function getCalendarEntries(
  workspaceId: string,
  userId: string,
  from: string,
  to: string,
): Promise<CalendarEntry[]> {
  const supabase = await createSupabaseServerClient();
  const timestampColumns: readonly (
    | "scheduled_at"
    | "due_at"
    | "occurred_at"
    | "completed_at"
  )[] = [
    "scheduled_at",
    "due_at",
    "occurred_at",
    "completed_at",
  ];

  const selectedColumns = [
    "id",
    "workspace_id",
    "calendar_id",
    "created_by",
    "entry_type",
    "status",
    "title",
    "description",
    "scheduled_at",
    "due_at",
    "occurred_at",
    "completed_at",
    "source_domain",
    "source_id",
    "source_event_key",
    "created_at",
    "updated_at",
  ].join(", ");

  const [responses, ownedCalendars, editablePermissions] = await Promise.all([
    Promise.all(
    timestampColumns.map((column) =>
      supabase
        .from("calendar_entries")
        .select(selectedColumns)
        .eq("workspace_id", workspaceId)
        .gte(column, from)
        .lt(column, to),
    ),
    ),
    supabase
      .from("calendars")
      .select("id")
      .eq("workspace_id", workspaceId)
      .eq("owner_user_id", userId),
    supabase
      .from("calendar_permissions")
      .select("calendar_id")
      .eq("workspace_id", workspaceId)
      .eq("grantee_user_id", userId)
      .eq("permission_level", "edit"),
  ]);

  if (ownedCalendars.error || editablePermissions.error) {
    throw ownedCalendars.error ?? editablePermissions.error;
  }

  const editableCalendarIds = new Set([
    ...(ownedCalendars.data ?? []).map((calendar) => calendar.id),
    ...(editablePermissions.data ?? []).map((permission) => permission.calendar_id),
  ]);

  const rowsById = new Map<string, CalendarEntry>();

  for (const response of responses) {
    if (response.error) {
      throw response.error;
    }

    const rows = calendarEntryDatabaseRowSchema
      .array()
      .parse(response.data ?? []);

    for (const row of rows) {
      rowsById.set(
        row.id,
        mapCalendarEntry(row, editableCalendarIds.has(row.calendar_id)),
      );
    }
  }

  return [...rowsById.values()].sort((left, right) => {
    const leftDate =
      left.occurredAt ??
      left.scheduledAt ??
      left.dueAt ??
      left.completedAt ??
      left.createdAt;
    const rightDate =
      right.occurredAt ??
      right.scheduledAt ??
      right.dueAt ??
      right.completedAt ??
      right.createdAt;

    return Date.parse(leftDate) - Date.parse(rightDate);
  });
}

export async function getPlannedCalendarAgendaEntries(
  workspaceId: string,
  from: string,
  to: string,
): Promise<CalendarAgendaEntry[]> {
  const supabase = await createSupabaseServerClient();
  const rangeStart = Date.parse(from);
  const rangeEnd = Date.parse(to);
  const rows = await Promise.all([
    supabase
      .from("calendar_entries")
      .select("id, title, scheduled_at, due_at")
      .eq("workspace_id", workspaceId)
      .eq("entry_type", "planned_action")
      .eq("status", "planned")
      .gte("scheduled_at", from)
      .lt("scheduled_at", to),
    supabase
      .from("calendar_entries")
      .select("id, title, scheduled_at, due_at")
      .eq("workspace_id", workspaceId)
      .eq("entry_type", "planned_action")
      .eq("status", "planned")
      .gte("due_at", from)
      .lt("due_at", to),
  ]);

  const resultById = new Map<string, CalendarAgendaEntry>();
  for (const response of rows) {
    if (response.error) {
      throw response.error;
    }

    const parsedRows = calendarAgendaEntryDatabaseRowSchema.array().parse(response.data ?? []);
    for (const row of parsedRows) {
      const agendaAt = [row.scheduled_at, row.due_at]
        .filter((value): value is string => value !== null)
        .filter((value) => {
          const timestamp = Date.parse(value);
          return timestamp >= rangeStart && timestamp < rangeEnd;
        })
        .sort((left, right) => Date.parse(left) - Date.parse(right))[0];

      if (!agendaAt) {
        continue;
      }

      resultById.set(row.id, calendarAgendaEntrySchema.parse({
        id: row.id,
        title: row.title,
        scheduledAt: row.scheduled_at,
        dueAt: row.due_at,
        agendaAt,
      }));
    }
  }

  return [...resultById.values()].sort((left, right) => {
    return Date.parse(left.agendaAt) - Date.parse(right.agendaAt);
  });
}
