import { getServerContext } from "@/core/context/server-context";
import { retryMarketResearchApplication } from "@/features/markets/application/retry-market-research.application";
import { z } from "zod";

interface RouteContext {
  params: Promise<{ researchId: string }>;
}

export async function POST(request: Request, routeContext: RouteContext) {
  try {
    const { searchParams } = new URL(request.url);
    const context = await getServerContext(
      searchParams.get("workspaceId") ?? undefined,
    );
    const { researchId } = await routeContext.params;
    const parsedId = z.string().uuid().safeParse(researchId);
    if (!parsedId.success) {
      return Response.json(
        { ok: false, error: "MARKET_RESEARCH_ID_INVALID" },
        { status: 400 },
      );
    }
    const research = await retryMarketResearchApplication({
      researchId: parsedId.data,
      workspaceId: context.workspaceId,
      userId: context.userId,
    });
    return Response.json({ ok: true, research }, { status: 202 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message === "MARKET_RESEARCH_PREMIUM_REQUIRED") {
      return Response.json(
        { ok: false, error: "MARKET_RESEARCH_PREMIUM_REQUIRED" },
        { status: 403 },
      );
    }
    if (message.includes("MARKET_RESEARCH_COMPLETION_NOT_RETRYABLE")) {
      return Response.json(
        { ok: false, error: "MARKET_RESEARCH_COMPLETION_NOT_RETRYABLE" },
        { status: 409 },
      );
    }
    console.error("RETRY MARKET RESEARCH COMPLETION ERROR:", error);
    return Response.json(
      { ok: false, error: "MARKET_RESEARCH_RETRY_FAILED" },
      { status: 500 },
    );
  }
}
