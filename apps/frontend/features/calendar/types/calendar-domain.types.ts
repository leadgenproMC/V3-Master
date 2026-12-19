export type CalendarType = "personal" | "workspace" | "team" | "shared" | "external";

export type CalendarStatus = "active" | "inactive" | "archived";

export type CalendarVisibility = "private" | "shared" | "busy_only" | "organization";

export type EventType =
  | "meeting"
  | "call"
  | "video_call"
  | "presentation"
  | "demo"
  | "interview"
  | "project_review"
  | "commercial_activity"
  | "marketing_activity"
  | "internal_event"
  | "external_event";

export type EventStatus =
  | "draft"
  | "scheduled"
  | "confirmed"
  | "in_progress"
  | "completed"
  | "cancelled"
  | "rescheduled"
  | "no_show";

export type TaskStatus =
  | "backlog"
  | "pending"
  | "scheduled"
  | "in_progress"
  | "blocked"
  | "completed"
  | "cancelled";

export type TaskPriority = "low" | "normal" | "high" | "urgent";

export type ActivityStatus =
  | "planned"
  | "in_progress"
  | "completed"
  | "cancelled";

export type RecurrenceFrequency = "daily" | "weekly" | "monthly" | "yearly";

export type ReminderChannel = "in_app" | "email" | "sms" | "push";

export type ReminderStatus = "pending" | "delivered" | "failed" | "cancelled";

export type AIAutonomyLevel = "suggest" | "approve" | "authorized_automation";

export interface CalendarMember {
  id: string;
  calendarId: string;
  userId: string;
  role: "owner" | "editor" | "viewer";
  permissionLevel: "read" | "edit";
  joinedAt: string;
}

export interface Calendar {
  id: string;
  name: string;
  description: string | null;
  calendarType: CalendarType;
  ownerType: "personal_account" | "organization";
  ownerId: string | null;
  organizationId: string | null;
  workspaceId: string;
  teamId: string | null;
  timezone: string;
  visibility: CalendarVisibility;
  status: CalendarStatus;
  color: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CalendarEvent {
  id: string;
  calendarId: string;
  title: string;
  description: string | null;
  eventType: EventType;
  startAt: string;
  endAt: string;
  timezone: string;
  allDay: boolean;
  location: string | null;
  organizerId: string | null;
  status: EventStatus;
  recurrenceRuleId: string | null;
  sourceDomain: string | null;
  sourceEntityType: string | null;
  sourceEntityId: string | null;
  externalSourceId: string | null;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface EventParticipant {
  id: string;
  eventId: string;
  userId: string | null;
  email: string | null;
  name: string | null;
  role: "organizer" | "required" | "optional";
  responseStatus: "pending" | "accepted" | "declined" | "tentative";
  respondedAt: string | null;
}

export interface CalendarTask {
  id: string;
  calendarId: string | null;
  title: string;
  description: string | null;
  priority: TaskPriority;
  status: TaskStatus;
  startAt: string | null;
  dueAt: string | null;
  estimatedDuration: number | null;
  actualDuration: number | null;
  timezone: string | null;
  parentTaskId: string | null;
  recurrenceRuleId: string | null;
  sourceDomain: string | null;
  sourceEntityType: string | null;
  sourceEntityId: string | null;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TaskAssignment {
  id: string;
  taskId: string;
  userId: string;
  role: "responsible" | "collaborator";
  assignedAt: string;
  assignedBy: string | null;
}

export interface CalendarActivity {
  id: string;
  title: string;
  description: string | null;
  activityType: string;
  status: ActivityStatus;
  priority: TaskPriority;
  sourceDomain: string | null;
  sourceEntityType: string | null;
  sourceEntityId: string | null;
  calendarId: string | null;
  ownerId: string | null;
  organizationId: string | null;
  workspaceId: string;
  createdAt: string;
  updatedAt: string;
}

export interface RecurrenceRule {
  id: string;
  frequency: RecurrenceFrequency;
  interval: number;
  weekDays: number[] | null;
  monthDays: number[] | null;
  until: string | null;
  count: number | null;
  exceptions: string[];
  timezone: string;
}

export interface Reminder {
  id: string;
  targetType: "event" | "task";
  targetId: string;
  triggerAt: string;
  notificationChannel: ReminderChannel;
  status: ReminderStatus;
  deliveryReference: string | null;
  createdAt: string;
}

export interface AvailabilityRule {
  id: string;
  calendarId: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  isAvailable: boolean;
  timezone: string;
}

export interface TimeBlock {
  id: string;
  calendarId: string;
  title: string;
  startAt: string;
  endAt: string;
  timezone: string;
  isAvailable: boolean;
  createdAt: string;
}

export interface ExternalCalendarConnection {
  id: string;
  provider: "google" | "outlook" | "apple" | "caldav";
  ownerType: "personal_account" | "organization";
  ownerId: string | null;
  organizationId: string | null;
  workspaceId: string;
  externalAccountReference: string | null;
  permissions: string[];
  syncDirection: "import_only" | "export_only" | "bidirectional" | "read_only";
  connectionStatus: "connected" | "disconnected" | "error";
  lastSyncAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ExternalCalendarMapping {
  id: string;
  connectionId: string;
  internalEventId: string | null;
  externalEventId: string | null;
  syncedAt: string;
}

export interface PlanningRecommendation {
  id: string;
  workspaceId: string;
  title: string;
  description: string | null;
  objectives: string[];
  recommendedActivities: Array<{
    title: string;
    description: string | null;
    priority: TaskPriority;
    estimatedDuration: number | null;
    suggestedStartAt: string | null;
    suggestedEndAt: string | null;
  }>;
  priorityAssessment: string | null;
  responsibleParticipants: string[];
  suggestedSchedule: Array<{
    activityId: string;
    startAt: string;
    endAt: string;
    calendarId: string;
  }>;
  dependencies: string[];
  reminderPlan: Array<{
    activityId: string;
    triggerAt: string;
    channel: ReminderChannel;
  }>;
  conflictAnalysis: string | null;
  workloadAnalysis: string | null;
  deadlineRisks: string | null;
  optimizationRecommendations: string | null;
  assumptionsAndConstraints: string[];
  approvalStatus: AIAutonomyLevel;
  createdAt: string;
  updatedAt: string;
}

export interface CalendarDashboardData {
  calendars: Calendar[];
  events: CalendarEvent[];
  tasks: CalendarTask[];
  activities: CalendarActivity[];
  reminders: Reminder[];
  availability: AvailabilityRule[];
  planningRecommendations: PlanningRecommendation[];
}

export interface CalendarFilters {
  calendarIds: string[];
  eventTypes: EventType[];
  statuses: EventStatus[];
  dateRange: { from: string; to: string } | null;
  search: string | null;
}

export type CalendarViewMode = "day" | "week" | "month" | "agenda" | "tasks";

export interface CalendarSlot {
  startAt: string;
  endAt: string;
  isAvailable: boolean;
  events: CalendarEvent[];
}

export interface RecurrenceException {
  id: string;
  recurrenceRuleId: string;
  occurrenceDate: string;
  exceptionType: "skip" | "modify" | "replace";
  modifiedStartAt: string | null;
  modifiedEndAt: string | null;
  modifiedTitle: string | null;
  modifiedLocation: string | null;
  createdAt: string;
}

export type CalendarSyncStatus = "pending" | "in_progress" | "completed" | "failed";

export interface CalendarSyncJob {
  id: string;
  connectionId: string;
  provider: "google" | "outlook" | "apple" | "caldav";
  syncDirection: "import_only" | "export_only" | "bidirectional" | "read_only";
  status: CalendarSyncStatus;
  recordsProcessed: number;
  recordsCreated: number;
  recordsUpdated: number;
  recordsDeleted: number;
  errorMessage: string | null;
  startedAt: string | null;
  completedAt: string | null;
  createdAt: string;
}

export type ConflictResolution = "internal_wins" | "external_wins" | "manual";

export interface CalendarSyncConflict {
  id: string;
  syncJobId: string;
  internalId: string | null;
  externalId: string | null;
  field: string;
  internalValue: string | null;
  externalValue: string | null;
  resolution: ConflictResolution | null;
  resolvedAt: string | null;
  resolvedBy: string | null;
  createdAt: string;
}

export type ChangeLogAction =
  | "create"
  | "update"
  | "delete"
  | "archive"
  | "restore"
  | "share"
  | "unshare"
  | "assign"
  | "complete"
  | "cancel"
  | "reschedule"
  | "ai_approve"
  | "ai_apply"
  | "sync_import"
  | "sync_export";

export interface CalendarChangeLog {
  id: string;
  workspaceId: string;
  resourceType: "calendar" | "event" | "task" | "activity" | "reminder" | "recurrence";
  resourceId: string;
  action: ChangeLogAction;
  actorId: string | null;
  previousValues: Record<string, unknown> | null;
  newValues: Record<string, unknown> | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
}

export type CalendarIntegrationProvider = "google" | "outlook" | "apple" | "caldav";

export interface CalendarAvailabilityQuery {
  calendarIds: string[];
  from: string;
  to: string;
  timezone: string;
  excludeBusyOnly: boolean;
}

export interface CalendarAvailabilitySlot {
  startAt: string;
  endAt: string;
  isAvailable: boolean;
  calendars: { calendarId: string; isBusy: boolean }[];
}

export interface CalendarConflict {
  id: string;
  eventId: string;
  conflictingEventId: string;
  overlapStart: string;
  overlapEnd: string;
  severity: "low" | "medium" | "high";
  resolved: boolean;
  createdAt: string;
}

export interface CalendarAnalyticsFact {
  id: string;
  workspaceId: string;
  metric: string;
  value: number;
  periodStart: string;
  periodEnd: string;
  createdAt: string;
}
