# calendar

## Responsibility
Manage time, events and commercial follow-up scheduling.

## Typical responsibilities
- planned actions
- meetings and events
- reminders and follow-up windows
- agenda optimization
- AI suggestions for timing and prioritization

## Modelo de datos (BD Supabase)
Todas las tablas del dominio `calendar` residen en el schema `public` y aplican **aislamiento B2B/B2C estricto por `workspace_id`**:

- `calendars` — calendarios personales (B2C, `personal_account_id`) y organizacionales (B2B, `organization_id`), resueltos vía `workspaces.tenant_type`.
- `calendar_members` — miembros y permisos de calendarios compartidos.
- `calendar_events` — compromisos temporales con rango `start_at`/`end_at` en UTC.
- `calendar_event_participants` — participantes e invitados (internos o externos).
- `calendar_tasks` — trabajo pendiente con prioridad, estados y dependencias.
- `calendar_task_assignments` — responsables y colaboradores de tareas.
- `calendar_task_dependencies` — dependencias entre tareas (sin ciclos).
- `calendar_task_time_blocks` — bloques de trabajo reservados para tareas.
- `calendar_activities` — acciones de negocio vinculadas a procesos de otros dominios (no copia sus datos).
- `recurrence_series` / `recurrence_exceptions` — definición de repetición y excepciones individuales.
- `reminders` — recordatorios con clave de idempotencia.
- `availability_rules` / `availability_exceptions` / `availability_blocks` — disponibilidad y coordinación.
- `external_calendar_connections` / `external_calendar_resources` — conexiones con proveedores externos (OAuth, credenciales cifradas).
- `external_event_mappings` / `external_task_mappings` — correspondencia interna ↔ externa.
- `calendar_sync_jobs` / `calendar_sync_conflicts` — operaciones y conflictos de sincronización.
- `calendar_change_log` — historial de modificaciones (auditoría).
- `planning_recommendations` — planes de actividad generados por IA (Smart Activity Plan).

## Aislamiento multi-tenant (B2B/B2C)
- Cada tabla de calendar lleva `workspace_id`, `tenant_type`, `organization_id` y `personal_account_id`.
- RLS habilitado en todas las tablas: acceso solo si el usuario es `workspace_member` del workspace, o dueño de la `personal_account` (B2C), o dueño de la `organization` (B2B).
- Ninguna consulta de calendar devuelve datos de un workspace al que el usuario no tenga acceso.
- Los calendarios personales se crean automáticamente al registrarse un usuario (trigger `on_auth_user_created_personal_workspace`).

## Créditos
Las operaciones de calendar **no consumen créditos Lead Journey**.

## Responsive
Calendar utiliza exactamente el mismo sistema responsive de `workspace-editor` (mismos breakpoints, navegación y paneles). No se autoriza rediseño visual.

## Orden de aplicación (BD local y remota)
1. `20261114000000_clean_drop_all_public_objects.sql` — limpieza total del schema `public`.
2. `schema_multi_tenant.sql` — esquema multi-tenant B2B/B2C con tablas calendar y statistics.
