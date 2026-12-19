import {
  createCalendarActivity,
  writeCalendarChangeLog,
} from "@/features/calendar/repositories/calendar-domain.repository";

import type { CreateCalendarActivityInput } from "@/features/calendar/contracts/calendar-domain.contracts";

/**
 * Registra una actividad de calendario vinculada a una entidad de otro dominio.
 * Sigue la regla de propiedad de actividades (sección 6.4 de la especificación):
 * calendar registra la relación con la entidad de origen pero no modifica su estado.
 */
export async function registerCrossDomainActivity({
  workspaceId,
  title,
  description,
  activityType,
  sourceDomain,
  sourceEntityType,
  sourceEntityId,
  ownerId,
  organizationId,
  calendarId,
  actorId,
}: {
  workspaceId: string;
  title: string;
  description?: string | null;
  activityType: string;
  sourceDomain: string;
  sourceEntityType: string;
  sourceEntityId: string;
  ownerId?: string | null;
  organizationId?: string | null;
  calendarId?: string | null;
  actorId?: string | null;
}) {
  const input: CreateCalendarActivityInput = {
    title,
    description: description ?? null,
    activityType,
    priority: "normal",
    sourceDomain,
    sourceEntityType,
    sourceEntityId,
    calendarId: calendarId ?? null,
    ownerId: ownerId ?? null,
    organizationId: organizationId ?? null,
  };

  const activity = await createCalendarActivity(workspaceId, input);

  if (actorId) {
    await writeCalendarChangeLog(
      workspaceId,
      "activity",
      activity.id,
      "create",
      actorId,
      null,
      {
        title: activity.title,
        sourceDomain: activity.source_domain,
        sourceEntityType: activity.source_entity_type,
        sourceEntityId: activity.source_entity_id,
      },
      null,
    );
  }

  return activity;
}

/**
 * Tipos de fuente soportados para actividades cruzadas.
 * Se mantiene sincronizado con validate_calendar_entry_source() en BD.
 */
export const CALENDAR_SOURCE_DOMAINS = {
  campaigns: "campaigns",
  email_campaigns: "email_campaigns",
  lead_generation: "lead_generation",
  strategy_ai: "strategy_ai",
  prospect_profile: "prospect_profile",
  marketing_approach: "marketing_approach",
  markets: "markets",
  analytics: "analytics",
  dashboard: "dashboard",
} as const;

export type CalendarSourceDomain =
  (typeof CALENDAR_SOURCE_DOMAINS)[keyof typeof CALENDAR_SOURCE_DOMAINS];
