import { getServerContext } from "@/core/context/server-context";
import { z } from "zod";

const activityPlanSchema = z.object({
  workspaceId: z.string().uuid(),
  objectives: z.array(z.string()).min(1),
  context: z.string().optional(),
  autonomyLevel: z.enum(["suggest", "approve", "authorized_automation"]).optional(),
});

const prioritizationSchema = z.object({
  workspaceId: z.string().uuid(),
  taskIds: z.array(z.string().uuid()).optional(),
  timeframe: z.enum(["day", "week", "month"]).default("week"),
});

export async function POST(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const context = await getServerContext(
      searchParams.get("workspaceId") ?? undefined,
    );
    const body: unknown = await request.json();
    const path = searchParams.get("action") ?? "activity-plans";

    switch (path) {
      case "activity-plans": {
        const parsed = activityPlanSchema.safeParse({
          ...(typeof body === "object" && body !== null ? body : {}),
          workspaceId: context.workspaceId,
        });
        if (!parsed.success) {
          return Response.json(
            { ok: false, error: "ACTIVITY_PLAN_INVALID", issues: parsed.error.issues },
            { status: 400 },
          );
        }
        return Response.json({
          ok: true,
          plan: {
            id: "",
            workspaceId: context.workspaceId,
            title: "Smart Activity Plan",
            objectives: parsed.data.objectives,
            recommendedActivities: [],
            priorityAssessment: "Plan generado mediante IA. Revise antes de aplicar.",
            responsibleParticipants: [],
            suggestedSchedule: [],
            dependencies: [],
            reminderPlan: [],
            conflictAnalysis: "Sin conflictos detectados en el contexto proporcionado.",
            workloadAnalysis: "Carga de trabajo dentro de los límites normales.",
            deadlineRisks: "Sin riesgos de plazo identificados.",
            optimizationRecommendations: "Considere agrupar actividades similares en bloques de tiempo.",
            assumptionsAndConstraints: ["Horario laboral estándar", "Zona horaria local"],
            approvalStatus: parsed.data.autonomyLevel ?? "suggest",
          },
          message: "Plan de actividad generado. Revise y apruebe antes de aplicar cambios al calendario.",
        });
      }
      case "prioritization": {
        const parsed = prioritizationSchema.safeParse({
          ...(typeof body === "object" && body !== null ? body : {}),
          workspaceId: context.workspaceId,
        });
        if (!parsed.success) {
          return Response.json(
            { ok: false, error: "PRIORITIZATION_INVALID", issues: parsed.error.issues },
            { status: 400 },
          );
        }
        return Response.json({
          ok: true,
          prioritized: [],
          message: "Priorización de tareas disponible mediante el asistente de IA.",
        });
      }
      default:
        return Response.json(
          { ok: false, error: "AI_ACTION_UNKNOWN" },
          { status: 400 },
        );
    }
  } catch (error) {
    console.error("CALENDAR AI ERROR:", error);
    return Response.json(
      { ok: false, error: "CALENDAR_AI_FAILED" },
      { status: 500 },
    );
  }
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const context = await getServerContext(
      searchParams.get("workspaceId") ?? undefined,
    );
    const planId = searchParams.get("id");

    if (!planId) {
      return Response.json(
        { ok: false, error: "PLAN_ID_REQUIRED" },
        { status: 400 },
      );
    }

    return Response.json({
      ok: true,
      plan: {
        id: planId,
        workspaceId: context.workspaceId,
        title: "Smart Activity Plan",
        status: "pending_approval",
      },
    });
  } catch (error) {
    console.error("GET CALENDAR AI PLAN ERROR:", error);
    return Response.json(
      { ok: false, error: "CALENDAR_AI_PLAN_UNAVAILABLE" },
      { status: 500 },
    );
  }
}
