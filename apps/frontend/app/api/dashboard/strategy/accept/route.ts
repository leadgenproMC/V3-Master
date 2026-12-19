import { getServerContext } from "@/core/context/server-context";
import { acceptDashboardStrategyRecommendation } from "@/features/dashboard/repositories/dashboard-strategy.repository";
import { dashboardStrategyAcceptanceRequestSchema } from "@/features/dashboard/contracts/dashboard-strategy.contract";

const privateResponseHeaders = { "Cache-Control": "no-store" };

export async function POST(request: Request) {
  const body: unknown = await request.json().catch(() => null);
  const parsed = dashboardStrategyAcceptanceRequestSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { ok: false, error: "DASHBOARD_STRATEGY_ACCEPTANCE_REQUEST_INVALID" },
      { status: 400, headers: privateResponseHeaders },
    );
  }

  try {
    const context = await getServerContext(parsed.data.workspaceId);
    const accepted = await acceptDashboardStrategyRecommendation({
      workspaceId: context.workspaceId,
      userId: context.userId,
      recommendationId: parsed.data.recommendationId,
    });

    return Response.json({
      ok: true,
      recommendationId: accepted.recommendation_id,
      acceptedAt: accepted.accepted_at,
    }, { headers: privateResponseHeaders });
  } catch (error) {
    console.error("ACCEPT DASHBOARD STRATEGY RECOMMENDATION ERROR");
    const message = error instanceof Error ? error.message : "";
    const status = message === "UNAUTHENTICATED"
      ? 401
      : message === "WORKSPACE_NOT_FOUND"
        || message === "DASHBOARD_STRATEGY_RECOMMENDATION_NOT_FOUND"
        ? 404
        : message === "DASHBOARD_STRATEGY_WORKSPACE_ACCESS_DENIED"
          ? 403
          : 500;
    return Response.json(
      {
        ok: false,
        error: message === "UNAUTHENTICATED"
          ? "UNAUTHENTICATED"
          : message === "WORKSPACE_NOT_FOUND"
            ? "WORKSPACE_NOT_FOUND"
            : status === 404
              ? "DASHBOARD_STRATEGY_RECOMMENDATION_NOT_FOUND"
              : status === 403
                ? "DASHBOARD_STRATEGY_WORKSPACE_ACCESS_DENIED"
                : "DASHBOARD_STRATEGY_ACCEPTANCE_FAILED",
      },
      { status, headers: privateResponseHeaders },
    );
  }
}
