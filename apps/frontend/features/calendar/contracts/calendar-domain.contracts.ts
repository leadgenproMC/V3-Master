import { z } from "zod";

const zonedDateTimeSchema = z.string().refine(
  (value) =>
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(value) &&
    Number.isFinite(Date.parse(value)),
  "Expected an ISO 8601 timestamp with an explicit timezone",
);

const optionalZonedDateTimeSchema = zonedDateTimeSchema.nullable().optional();
const uuidSchema = z.string().uuid();
const optionalUuidSchema = uuidSchema.nullable().optional();

// ============================================================
// Calendars
// ============================================================

export const createCalendarSchema = z
  .object({
    name: z.string().trim().min(1).max(200),
    description: z.string().trim().max(1000).nullable().optional(),
    calendarType: z.enum([
      "personal",
      "workspace",
      "team",
      "shared",
      "external",
    ]),
    ownerType: z.enum(["personal_account", "organization"]),
    ownerId: optionalUuidSchema,
    organizationId: optionalUuidSchema,
    teamId: optionalUuidSchema,
    timezone: z.string().trim().min(1).max(100),
    visibility: z.enum(["private", "shared", "busy_only", "organization"]),
    status: z.enum(["active", "inactive", "archived"]),
    color: z.string().trim().max(20).nullable().optional(),
  })
  .strict();

export const updateCalendarSchema = createCalendarSchema
  .partial()
  .omit({ calendarType: true, ownerType: true })
  .strict();

export const calendarDatabaseRowSchema = z
  .object({
    id: uuidSchema,
    workspace_id: uuidSchema,
    name: z.string(),
    description: z.string().nullable(),
    calendar_type: z.enum([
      "personal",
      "workspace",
      "team",
      "shared",
      "external",
    ]),
    owner_type: z.enum(["personal_account", "organization"]),
    owner_id: optionalUuidSchema,
    organization_id: optionalUuidSchema,
    team_id: optionalUuidSchema,
    timezone: z.string(),
    visibility: z.enum(["private", "shared", "busy_only", "organization"]),
    status: z.enum(["active", "inactive", "archived"]),
    color: z.string().nullable(),
    created_at: zonedDateTimeSchema,
    updated_at: zonedDateTimeSchema,
  })
  .strict();

export type CreateCalendarInput = z.infer<typeof createCalendarSchema>;
export type UpdateCalendarInput = z.infer<typeof updateCalendarSchema>;
export type CalendarDatabaseRow = z.infer<typeof calendarDatabaseRowSchema>;

// ============================================================
// Calendar Members
// ============================================================

export const addCalendarMemberSchema = z
  .object({
    calendarId: uuidSchema,
    userId: uuidSchema,
    role: z.enum(["owner", "editor", "viewer"]),
    permissionLevel: z.enum(["read", "edit"]),
  })
  .strict();

export const calendarMemberDatabaseRowSchema = z
  .object({
    id: uuidSchema,
    calendar_id: uuidSchema,
    user_id: uuidSchema,
    role: z.enum(["owner", "editor", "viewer"]),
    permission_level: z.enum(["read", "edit"]),
    joined_at: zonedDateTimeSchema,
  })
  .strict();

export type AddCalendarMemberInput = z.infer<typeof addCalendarMemberSchema>;
export type CalendarMemberDatabaseRow = z.infer<
  typeof calendarMemberDatabaseRowSchema
>;

// ============================================================
// Calendar Events
// ============================================================

const calendarEventSchemaBase = z
  .object({
    calendarId: uuidSchema,
    title: z.string().trim().min(1).max(300),
    description: z.string().trim().max(2000).nullable().optional(),
    eventType: z.enum([
      "meeting",
      "call",
      "video_call",
      "presentation",
      "demo",
      "interview",
      "project_review",
      "commercial_activity",
      "marketing_activity",
      "internal_event",
      "external_event",
    ]),
    startAt: zonedDateTimeSchema,
    endAt: zonedDateTimeSchema,
    timezone: z.string().trim().min(1).max(100),
    allDay: z.boolean().default(false),
    location: z.string().trim().max(500).nullable().optional(),
    organizerId: optionalUuidSchema,
    status: z.enum([
      "draft",
      "scheduled",
      "confirmed",
      "in_progress",
      "completed",
      "cancelled",
      "rescheduled",
      "no_show",
    ]),
    recurrenceRuleId: optionalUuidSchema,
    sourceDomain: z.string().trim().max(100).nullable().optional(),
    sourceEntityType: z.string().trim().max(100).nullable().optional(),
    sourceEntityId: optionalUuidSchema,
    externalSourceId: z.string().trim().max(200).nullable().optional(),
  })
  .strict();

export const createCalendarEventSchema = calendarEventSchemaBase.refine(
  (data) => Date.parse(data.startAt) < Date.parse(data.endAt),
  { message: "La fecha de fin debe ser posterior al inicio", path: ["endAt"] },
);

export const updateCalendarEventSchema = calendarEventSchemaBase
  .partial()
  .omit({ calendarId: true })
  .strict()
  .refine(
    (data) => {
      if (!data.startAt || !data.endAt) return true;
      return Date.parse(data.startAt) < Date.parse(data.endAt);
    },
    { message: "La fecha de fin debe ser posterior al inicio", path: ["endAt"] },
  );

export const calendarEventDatabaseRowSchema = z
  .object({
    id: uuidSchema,
    calendar_id: uuidSchema,
    title: z.string(),
    description: z.string().nullable(),
    event_type: z.string(),
    start_at: zonedDateTimeSchema,
    end_at: zonedDateTimeSchema,
    timezone: z.string(),
    all_day: z.boolean(),
    location: z.string().nullable(),
    organizer_id: optionalUuidSchema,
    status: z.string(),
    recurrence_rule_id: optionalUuidSchema,
    source_domain: z.string().nullable(),
    source_entity_type: z.string().nullable(),
    source_entity_id: optionalUuidSchema,
    external_source_id: z.string().nullable(),
    created_by: optionalUuidSchema,
    created_at: zonedDateTimeSchema,
    updated_at: zonedDateTimeSchema,
  })
  .strict();

export type CreateCalendarEventInput = z.infer<
  typeof createCalendarEventSchema
>;
export type UpdateCalendarEventInput = z.infer<
  typeof updateCalendarEventSchema
>;
export type CalendarEventDatabaseRow = z.infer<
  typeof calendarEventDatabaseRowSchema
>;

// ============================================================
// Event Participants
// ============================================================

export const addEventParticipantSchema = z
  .object({
    eventId: uuidSchema,
    userId: optionalUuidSchema,
    email: z.string().email().nullable().optional(),
    name: z.string().trim().max(200).nullable().optional(),
    role: z.enum(["organizer", "required", "optional"]),
  })
  .strict();

export const eventParticipantDatabaseRowSchema = z
  .object({
    id: uuidSchema,
    event_id: uuidSchema,
    user_id: optionalUuidSchema,
    email: z.string().nullable(),
    name: z.string().nullable(),
    role: z.enum(["organizer", "required", "optional"]),
    response_status: z.enum([
      "pending",
      "accepted",
      "declined",
      "tentative",
    ]),
    responded_at: z.string().nullable(),
  })
  .strict();

export type AddEventParticipantInput = z.infer<
  typeof addEventParticipantSchema
>;
export type EventParticipantDatabaseRow = z.infer<
  typeof eventParticipantDatabaseRowSchema
>;

// ============================================================
// Calendar Tasks
// ============================================================

const calendarTaskSchemaBase = z
  .object({
    calendarId: optionalUuidSchema,
    title: z.string().trim().min(1).max(300),
    description: z.string().trim().max(2000).nullable().optional(),
    priority: z.enum(["low", "normal", "high", "urgent"]),
    status: z.enum([
      "backlog",
      "pending",
      "scheduled",
      "in_progress",
      "blocked",
      "completed",
      "cancelled",
    ]),
    startAt: optionalZonedDateTimeSchema,
    dueAt: optionalZonedDateTimeSchema,
    estimatedDuration: z.number().int().positive().nullable().optional(),
    timezone: z.string().trim().max(100).nullable().optional(),
    parentTaskId: optionalUuidSchema,
    recurrenceRuleId: optionalUuidSchema,
    sourceDomain: z.string().trim().max(100).nullable().optional(),
    sourceEntityType: z.string().trim().max(100).nullable().optional(),
    sourceEntityId: optionalUuidSchema,
  })
  .strict();

export const createCalendarTaskSchema = calendarTaskSchemaBase
  .refine(
    (data) => {
      if (!data.startAt || !data.dueAt) return true;
      return Date.parse(data.startAt) < Date.parse(data.dueAt);
    },
    {
      message: "La fecha de inicio debe ser anterior a la de vencimiento",
      path: ["dueAt"],
    },
  );

export const updateCalendarTaskSchema = calendarTaskSchemaBase
  .partial()
  .omit({ calendarId: true })
  .strict()
  .refine(
    (data) => {
      if (!data.startAt || !data.dueAt) return true;
      return Date.parse(data.startAt) < Date.parse(data.dueAt);
    },
    {
      message: "La fecha de inicio debe ser anterior a la de vencimiento",
      path: ["dueAt"],
    },
  );

export const calendarTaskDatabaseRowSchema = z
  .object({
    id: uuidSchema,
    calendar_id: optionalUuidSchema,
    title: z.string(),
    description: z.string().nullable(),
    priority: z.enum(["low", "normal", "high", "urgent"]),
    status: z.string(),
    start_at: z.string().nullable(),
    due_at: z.string().nullable(),
    estimated_duration: z.number().nullable(),
    actual_duration: z.number().nullable(),
    timezone: z.string().nullable(),
    parent_task_id: optionalUuidSchema,
    recurrence_rule_id: optionalUuidSchema,
    source_domain: z.string().nullable(),
    source_entity_type: z.string().nullable(),
    source_entity_id: optionalUuidSchema,
    created_by: optionalUuidSchema,
    created_at: zonedDateTimeSchema,
    updated_at: zonedDateTimeSchema,
  })
  .strict();

export type CreateCalendarTaskInput = z.infer<
  typeof createCalendarTaskSchema
>;
export type UpdateCalendarTaskInput = z.infer<
  typeof updateCalendarTaskSchema
>;
export type CalendarTaskDatabaseRow = z.infer<
  typeof calendarTaskDatabaseRowSchema
>;

// ============================================================
// Task Assignments
// ============================================================

export const assignTaskSchema = z
  .object({
    taskId: uuidSchema,
    userId: uuidSchema,
    role: z.enum(["responsible", "collaborator"]),
    assignedBy: optionalUuidSchema,
  })
  .strict();

export const taskAssignmentDatabaseRowSchema = z
  .object({
    id: uuidSchema,
    task_id: uuidSchema,
    user_id: uuidSchema,
    role: z.enum(["responsible", "collaborator"]),
    assigned_at: zonedDateTimeSchema,
    assigned_by: optionalUuidSchema,
  })
  .strict();

export type AssignTaskInput = z.infer<typeof assignTaskSchema>;
export type TaskAssignmentDatabaseRow = z.infer<
  typeof taskAssignmentDatabaseRowSchema
>;

// ============================================================
// Calendar Activities
// ============================================================

export const createCalendarActivitySchema = z
  .object({
    title: z.string().trim().min(1).max(300),
    description: z.string().trim().max(2000).nullable().optional(),
    activityType: z.string().trim().max(100),
    priority: z.enum(["low", "normal", "high", "urgent"]),
    sourceDomain: z.string().trim().max(100).nullable().optional(),
    sourceEntityType: z.string().trim().max(100).nullable().optional(),
    sourceEntityId: optionalUuidSchema,
    calendarId: optionalUuidSchema,
    ownerId: optionalUuidSchema,
    organizationId: optionalUuidSchema,
  })
  .strict();

export const calendarActivityDatabaseRowSchema = z
  .object({
    id: uuidSchema,
    title: z.string(),
    description: z.string().nullable(),
    activity_type: z.string(),
    status: z.string(),
    priority: z.enum(["low", "normal", "high", "urgent"]),
    source_domain: z.string().nullable(),
    source_entity_type: z.string().nullable(),
    source_entity_id: optionalUuidSchema,
    calendar_id: optionalUuidSchema,
    owner_id: optionalUuidSchema,
    organization_id: optionalUuidSchema,
    workspace_id: uuidSchema,
    created_at: zonedDateTimeSchema,
    updated_at: zonedDateTimeSchema,
  })
  .strict();

export type CreateCalendarActivityInput = z.infer<
  typeof createCalendarActivitySchema
>;
export type CalendarActivityDatabaseRow = z.infer<
  typeof calendarActivityDatabaseRowSchema
>;

// ============================================================
// Recurrence Rules & Exceptions
// ============================================================

export const createRecurrenceRuleSchema = z
  .object({
    frequency: z.enum(["daily", "weekly", "monthly", "yearly"]),
    interval: z.number().int().positive().default(1),
    weekDays: z.array(z.number().int().min(0).max(6)).nullable().optional(),
    monthDays: z.array(z.number().int().min(1).max(31)).nullable().optional(),
    until: optionalZonedDateTimeSchema,
    count: z.number().int().positive().nullable().optional(),
    timezone: z.string().trim().min(1).max(100),
  })
  .strict();

export const recurrenceRuleDatabaseRowSchema = z
  .object({
    id: uuidSchema,
    frequency: z.string(),
    interval: z.number(),
    week_days: z.array(z.number()).nullable(),
    month_days: z.array(z.number()).nullable(),
    until: z.string().nullable(),
    count: z.number().nullable(),
    timezone: z.string(),
  })
  .strict();

export const createRecurrenceExceptionSchema = z
  .object({
    recurrenceRuleId: uuidSchema,
    occurrenceDate: zonedDateTimeSchema,
    exceptionType: z.enum(["skip", "modify", "replace"]),
    modifiedStartAt: optionalZonedDateTimeSchema,
    modifiedEndAt: optionalZonedDateTimeSchema,
    modifiedTitle: z.string().trim().max(300).nullable().optional(),
    modifiedLocation: z.string().trim().max(500).nullable().optional(),
  })
  .strict();

export type CreateRecurrenceRuleInput = z.infer<
  typeof createRecurrenceRuleSchema
>;
export type RecurrenceRuleDatabaseRow = z.infer<
  typeof recurrenceRuleDatabaseRowSchema
>;
export type CreateRecurrenceExceptionInput = z.infer<
  typeof createRecurrenceExceptionSchema
>;

// ============================================================
// Reminders
// ============================================================

export const createReminderSchema = z
  .object({
    targetType: z.enum(["event", "task"]),
    targetId: uuidSchema,
    triggerAt: zonedDateTimeSchema,
    notificationChannel: z.enum(["in_app", "email", "sms", "push"]),
  })
  .strict();

export const reminderDatabaseRowSchema = z
  .object({
    id: uuidSchema,
    target_type: z.enum(["event", "task"]),
    target_id: uuidSchema,
    trigger_at: zonedDateTimeSchema,
    notification_channel: z.enum(["in_app", "email", "sms", "push"]),
    status: z.enum(["pending", "delivered", "failed", "cancelled"]),
    delivery_reference: z.string().nullable(),
    created_at: zonedDateTimeSchema,
  })
  .strict();

export type CreateReminderInput = z.infer<typeof createReminderSchema>;
export type ReminderDatabaseRow = z.infer<typeof reminderDatabaseRowSchema>;

// ============================================================
// Availability Rules
// ============================================================

export const createAvailabilityRuleSchema = z
  .object({
    calendarId: uuidSchema,
    dayOfWeek: z.number().int().min(0).max(6),
    startTime: z
      .string()
      .regex(/^\d{2}:\d{2}$/, "Formato HH:mm esperado"),
    endTime: z
      .string()
      .regex(/^\d{2}:\d{2}$/, "Formato HH:mm esperado"),
    isAvailable: z.boolean().default(true),
    timezone: z.string().trim().min(1).max(100),
  })
  .strict();

export const availabilityRuleDatabaseRowSchema = z
  .object({
    id: uuidSchema,
    calendar_id: uuidSchema,
    day_of_week: z.number(),
    start_time: z.string(),
    end_time: z.string(),
    is_available: z.boolean(),
    timezone: z.string(),
  })
  .strict();

export type CreateAvailabilityRuleInput = z.infer<
  typeof createAvailabilityRuleSchema
>;
export type AvailabilityRuleDatabaseRow = z.infer<
  typeof availabilityRuleDatabaseRowSchema
>;

// ============================================================
// Time Blocks
// ============================================================

export const createTimeBlockSchema = z
  .object({
    calendarId: uuidSchema,
    title: z.string().trim().min(1).max(200),
    startAt: zonedDateTimeSchema,
    endAt: zonedDateTimeSchema,
    timezone: z.string().trim().min(1).max(100),
    isAvailable: z.boolean().default(false),
  })
  .strict();

export const timeBlockDatabaseRowSchema = z
  .object({
    id: uuidSchema,
    calendar_id: uuidSchema,
    title: z.string(),
    start_at: zonedDateTimeSchema,
    end_at: zonedDateTimeSchema,
    timezone: z.string(),
    is_available: z.boolean(),
    created_at: zonedDateTimeSchema,
  })
  .strict();

export type CreateTimeBlockInput = z.infer<typeof createTimeBlockSchema>;
export type TimeBlockDatabaseRow = z.infer<typeof timeBlockDatabaseRowSchema>;

// ============================================================
// External Calendar Connections
// ============================================================

export const createExternalCalendarConnectionSchema = z
  .object({
    provider: z.enum(["google", "outlook", "apple", "caldav"]),
    ownerType: z.enum(["personal_account", "organization"]),
    ownerId: optionalUuidSchema,
    organizationId: optionalUuidSchema,
    externalAccountReference: z.string().trim().max(200).nullable().optional(),
    permissions: z.array(z.string()).default([]),
    syncDirection: z.enum([
      "import_only",
      "export_only",
      "bidirectional",
      "read_only",
    ]),
  })
  .strict();

export const externalCalendarConnectionDatabaseRowSchema = z
  .object({
    id: uuidSchema,
    provider: z.string(),
    owner_type: z.enum(["personal_account", "organization"]),
    owner_id: optionalUuidSchema,
    organization_id: optionalUuidSchema,
    external_account_reference: z.string().nullable(),
    permissions: z.array(z.string()),
    sync_direction: z.string(),
    connection_status: z.string(),
    last_sync_at: z.string().nullable(),
    workspace_id: uuidSchema,
    created_at: zonedDateTimeSchema,
    updated_at: zonedDateTimeSchema,
  })
  .strict();

export type CreateExternalCalendarConnectionInput = z.infer<
  typeof createExternalCalendarConnectionSchema
>;
export type ExternalCalendarConnectionDatabaseRow = z.infer<
  typeof externalCalendarConnectionDatabaseRowSchema
>;

// ============================================================
// External Calendar Mappings
// ============================================================

export const externalCalendarMappingDatabaseRowSchema = z
  .object({
    id: uuidSchema,
    connection_id: uuidSchema,
    internal_event_id: optionalUuidSchema,
    external_event_id: z.string().nullable(),
    synced_at: zonedDateTimeSchema,
  })
  .strict();

export type ExternalCalendarMappingDatabaseRow = z.infer<
  typeof externalCalendarMappingDatabaseRowSchema
>;

// ============================================================
// Calendar Sync Jobs
// ============================================================

export const calendarSyncJobDatabaseRowSchema = z
  .object({
    id: uuidSchema,
    connection_id: uuidSchema,
    provider: z.string(),
    sync_direction: z.string(),
    status: z.string(),
    records_processed: z.number(),
    records_created: z.number(),
    records_updated: z.number(),
    records_deleted: z.number(),
    error_message: z.string().nullable(),
    started_at: z.string().nullable(),
    completed_at: z.string().nullable(),
    created_at: zonedDateTimeSchema,
  })
  .strict();

export type CalendarSyncJobDatabaseRow = z.infer<
  typeof calendarSyncJobDatabaseRowSchema
>;

// ============================================================
// Calendar Sync Conflicts
// ============================================================

export const calendarSyncConflictDatabaseRowSchema = z
  .object({
    id: uuidSchema,
    sync_job_id: uuidSchema,
    internal_id: optionalUuidSchema,
    external_id: z.string().nullable(),
    field: z.string().trim().max(100),
    internal_value: z.string().nullable(),
    external_value: z.string().nullable(),
    resolution: z
      .enum(["internal_wins", "external_wins", "manual"])
      .nullable(),
    resolved_at: z.string().nullable(),
    resolved_by: optionalUuidSchema,
    created_at: zonedDateTimeSchema,
  })
  .strict();

export type CalendarSyncConflictDatabaseRow = z.infer<
  typeof calendarSyncConflictDatabaseRowSchema
>;

// ============================================================
// Calendar Change Log
// ============================================================

export const calendarChangeLogDatabaseRowSchema = z
  .object({
    id: uuidSchema,
    workspace_id: uuidSchema,
    resource_type: z.string(),
    resource_id: uuidSchema,
    action: z.string(),
    actor_id: optionalUuidSchema,
    previous_values: z.record(z.string(), z.unknown()).nullable(),
    new_values: z.record(z.string(), z.unknown()).nullable(),
    metadata: z.record(z.string(), z.unknown()).nullable(),
    created_at: zonedDateTimeSchema,
  })
  .strict();

export type CalendarChangeLogDatabaseRow = z.infer<
  typeof calendarChangeLogDatabaseRowSchema
>;

// ============================================================
// Planning Recommendations (Smart Activity Plan)
// ============================================================

export const createPlanningRecommendationSchema = z
  .object({
    workspaceId: uuidSchema,
    title: z.string().trim().min(1).max(300),
    description: z.string().trim().max(2000).nullable().optional(),
    objectives: z.array(z.string()).default([]),
    recommendedActivities: z
      .array(
        z.object({
          title: z.string().trim().min(1).max(300),
          description: z.string().trim().max(2000).nullable().optional(),
          priority: z.enum(["low", "normal", "high", "urgent"]),
          estimatedDuration: z.number().int().positive().nullable().optional(),
          suggestedStartAt: optionalZonedDateTimeSchema,
          suggestedEndAt: optionalZonedDateTimeSchema,
        }),
      )
      .default([]),
    priorityAssessment: z.string().nullable().optional(),
    responsibleParticipants: z.array(z.string()).default([]),
    suggestedSchedule: z
      .array(
        z.object({
          activityId: z.string(),
          startAt: zonedDateTimeSchema,
          endAt: zonedDateTimeSchema,
          calendarId: uuidSchema,
        }),
      )
      .default([]),
    dependencies: z.array(z.string()).default([]),
    reminderPlan: z
      .array(
        z.object({
          activityId: z.string(),
          triggerAt: zonedDateTimeSchema,
          channel: z.enum(["in_app", "email", "sms", "push"]),
        }),
      )
      .default([]),
    conflictAnalysis: z.string().nullable().optional(),
    workloadAnalysis: z.string().nullable().optional(),
    deadlineRisks: z.string().nullable().optional(),
    optimizationRecommendations: z.string().nullable().optional(),
    assumptionsAndConstraints: z.array(z.string()).default([]),
    approvalStatus: z.enum([
      "suggest",
      "approve",
      "authorized_automation",
    ]),
  })
  .strict();

export const planningRecommendationDatabaseRowSchema = z
  .object({
    id: uuidSchema,
    workspace_id: uuidSchema,
    title: z.string(),
    description: z.string().nullable(),
    objectives: z.array(z.string()),
    recommended_activities: z.array(z.unknown()),
    priority_assessment: z.string().nullable(),
    responsible_participants: z.array(z.string()),
    suggested_schedule: z.array(z.unknown()),
    dependencies: z.array(z.string()),
    reminder_plan: z.array(z.unknown()),
    conflict_analysis: z.string().nullable(),
    workload_analysis: z.string().nullable(),
    deadline_risks: z.string().nullable(),
    optimization_recommendations: z.string().nullable(),
    assumptions_and_constraints: z.array(z.string()),
    approval_status: z.enum([
      "suggest",
      "approve",
      "authorized_automation",
    ]),
    created_at: zonedDateTimeSchema,
    updated_at: zonedDateTimeSchema,
  })
  .strict();

export type CreatePlanningRecommendationInput = z.infer<
  typeof createPlanningRecommendationSchema
>;
export type PlanningRecommendationDatabaseRow = z.infer<
  typeof planningRecommendationDatabaseRowSchema
>;