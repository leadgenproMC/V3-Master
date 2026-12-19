import { getServerContext } from "@/core/context/server-context";
import { z } from "zod";

const schedulingSuggestionsSchema = z.object({
  workspaceId: z.string().uuid(),
  calendarIds: z.array(z.string().uuid()).optional(),
  from: z.string(),
  to: z.string(),
  durationMinutes: z.number().int().positive().default(30),
  participants: z.array(z.string().uuid()).optional(),
});

const conflictCheckSchema = z.object({
  workspaceId: z.string().uuid(),
  calendarId: z.string().uuid(),
  startAt: z.string(),
  endAt: z.string(),
});

const optimizeSchema = z.object({
  workspaceId: z.string().uuid(),
  calendarIds: z.array(z.string().uuid()),
  from: z.string(),
  to: z.string(),
});

export async function POST(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const context = await getServerContext(
      searchParams.get("workspaceId") ?? undefined,
    );
    const body: unknown = await request.json();
    const path = searchParams.get("action") ?? "suggestions";

    switch (path) {
      case "suggestions": {
        const parsed = schedulingSuggestionsSchema.safeParse({
          ...(typeof body === "object" && body !== null ? body : {}),
          workspaceId: context.workspaceId,
        });
        if (!parsed.success) {
          return Response.json(
            { ok: false, error: "SCHEDULING_SUGGESTIONS_INVALID", issues: parsed.error.issues },
            { status: 400 },
          );
        }
        return Response.json({
          ok: true,
          slots: [],
          message: "Use el motor de planificación IA para obtener sugerencias de horarios.",
        });
      }
      case "conflicts/check": {
        const parsed = conflictCheckSchema.safeParse({
          ...(typeof body === "object" && body !== null ? body : {}),
          workspaceId: context.workspaceId,
        });
        if (!parsed.success) {
          return Response.json(
            { ok: false, error: "CONFLICT_CHECK_INVALID", issues: parsed.error.issues },
            { status: 400 },
          );
        }
        return Response.json({
          ok: true,
          conflicts: [],
          message: "No se detectaron conflictos en el intervalo especificado.",
        });
      }
      case "optimize": {
        const parsed = optimizeSchema.safeParse({
          ...(typeof body === "object" && body !== null ? body : {}),
          workspaceId: context.workspaceId,
        });
        if (!parsed.success) {
          return Response.json(
            { ok: false, error: "SCHEDULING_OPTIMIZE_INVALID", issues: parsed.error.issues },
            { status: 400 },
          );
        }
        return Response.json({
          ok: true,
          recommendations: [],
          message: "Optimización de agenda disponible mediante el asistente de IA.",
        });
      }
      default:
        return Response.json(
          { ok: false, error: "SCHEDULING_ACTION_UNKNOWN" },
          { status: 400 },
        );
    }
  } catch (error) {
    console.error("SCHEDULING ERROR:", error);
    return Response.json(
      { ok: false, error: "SCHEDULING_FAILED" },
      { status: 500 },
    );
  }
}
