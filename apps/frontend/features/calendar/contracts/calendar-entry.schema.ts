import { z } from "zod";

const zonedDateTimeSchema = z.string().refine(
  (value) =>
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(value) &&
    Number.isFinite(Date.parse(value)),
  "Expected an ISO 8601 timestamp with an explicit timezone",
);

export const calendarEntryRangeSchema = z
  .object({
    from: zonedDateTimeSchema,
    to: zonedDateTimeSchema,
  })
  .strict()
  .refine(
    ({ from, to }) => Date.parse(from) < Date.parse(to),
    {
      message: "The range start must be earlier than the range end",
      path: ["to"],
    },
  );

const optionalZonedDateTimeSchema = zonedDateTimeSchema.nullable().optional();

export const createPlannedCalendarEntrySchema = z
  .object({
    title: z.string().trim().min(1).max(200),
    description: z.string().trim().max(2000).nullable().optional(),
    scheduledAt: optionalZonedDateTimeSchema,
    dueAt: optionalZonedDateTimeSchema,
  })
  .strict()
  .refine(
    ({ scheduledAt, dueAt }) => Boolean(scheduledAt || dueAt),
    { message: "Provide a scheduled date or due date" },
  );

export const updateCalendarEntryStatusSchema = z.object({
  entryId: z.string().uuid(),
  status: z.enum(["completed", "cancelled"]),
}).strict();

export const updatePlannedCalendarEntrySchema = createPlannedCalendarEntrySchema.extend({
  entryId: z.string().uuid(),
}).strict();

export const calendarEntryDatabaseRowSchema = z
  .object({
    id: z.string().uuid(),
    workspace_id: z.string().uuid(),
    calendar_id: z.string().uuid(),
    created_by: z.string().uuid().nullable(),
    entry_type: z.enum(["planned_action", "activity"]),
    status: z.enum(["planned", "completed", "cancelled"]),
    title: z.string(),
    description: z.string().nullable(),
    scheduled_at: z.string().nullable(),
    due_at: z.string().nullable(),
    occurred_at: z.string().nullable(),
    completed_at: z.string().nullable(),
    source_domain: z.string().nullable(),
    source_id: z.string().nullable(),
    source_event_key: z.string().nullable(),
    created_at: z.string(),
    updated_at: z.string(),
  })
  .strict();

export type CalendarEntryDatabaseRow = z.infer<
  typeof calendarEntryDatabaseRowSchema
>;

export interface CalendarEntry {
  id: string;
  workspaceId: string;
  calendarId: string;
  createdBy: string | null;
  entryType: "planned_action" | "activity";
  status: "planned" | "completed" | "cancelled";
  title: string;
  description: string | null;
  scheduledAt: string | null;
  dueAt: string | null;
  occurredAt: string | null;
  completedAt: string | null;
  sourceDomain: string | null;
  sourceId: string | null;
  sourceEventKey: string | null;
  createdAt: string;
  updatedAt: string;
  canEdit: boolean;
}

export const calendarEntrySchema = z.object({
  id: z.string().uuid(),
  workspaceId: z.string().uuid(),
  calendarId: z.string().uuid(),
  createdBy: z.string().uuid().nullable(),
  entryType: z.enum(["planned_action", "activity"]),
  status: z.enum(["planned", "completed", "cancelled"]),
  title: z.string(),
  description: z.string().nullable(),
  scheduledAt: z.string().nullable(),
  dueAt: z.string().nullable(),
  occurredAt: z.string().nullable(),
  completedAt: z.string().nullable(),
  sourceDomain: z.string().nullable(),
  sourceId: z.string().nullable(),
  sourceEventKey: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
  canEdit: z.boolean(),
});

export const calendarAgendaEntrySchema = z.object({
  id: z.string().uuid(),
  title: z.string(),
  scheduledAt: z.string().nullable(),
  dueAt: z.string().nullable(),
  agendaAt: z.string(),
}).strict();

export const calendarAgendaEntryDatabaseRowSchema = z.object({
  id: z.string().uuid(),
  title: z.string(),
  scheduled_at: z.string().nullable(),
  due_at: z.string().nullable(),
}).strict();

export type CalendarAgendaEntry = z.infer<typeof calendarAgendaEntrySchema>;

export const calendarEntriesResponseSchema = z.object({
  ok: z.literal(true),
  entries: z.array(calendarEntrySchema),
});
