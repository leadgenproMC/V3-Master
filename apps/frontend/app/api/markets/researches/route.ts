import { getServerContext } from "@/core/context/server-context";
import { getMarketResearchApplication } from "@/features/markets/application/get-market-research.application";
import { startMarketResearchApplication } from "@/features/markets/application/start-market-research.application";
import { startMarketResearchSchema } from "@/features/markets/contracts/market-research.schema";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const context = await getServerContext(
      searchParams.get("workspaceId") ?? undefined,
    );
    const researchId = searchParams.get("id");

    if (researchId) {
      const result = await getMarketResearchApplication({
        workspaceId: context.workspaceId,
        userId: context.userId,
        researchId,
      });
      if (!result) {
        return Response.json(
          { ok: false, error: "MARKET_RESEARCH_NOT_FOUND" },
          { status: 404 },
        );
      }
      return Response.json({ ok: true, ...result });
    }

    const rawOffset = searchParams.get("offset");
    const offset = rawOffset === null ? 0 : Number(rawOffset);
    if (!Number.isSafeInteger(offset) || offset < 0) {
      return Response.json(
        { ok: false, error: "MARKET_RESEARCH_OFFSET_INVALID" },
        { status: 400 },
      );
    }

    const researches = await getMarketResearchApplication({
      workspaceId: context.workspaceId,
      userId: context.userId,
      offset,
    });
    return Response.json({ ok: true, ...researches });
  } catch (error) {
    if (error instanceof Error && error.message === "MARKET_RESEARCH_PREMIUM_REQUIRED") {
      return Response.json(
        { ok: false, error: "MARKET_RESEARCH_PREMIUM_REQUIRED" },
        { status: 403 },
      );
    }
    console.error("GET MARKET RESEARCHES ERROR:", error);
    return Response.json(
      { ok: false, error: "MARKET_RESEARCHES_UNAVAILABLE" },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const context = await getServerContext(
      searchParams.get("workspaceId") ?? undefined,
    );
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return Response.json(
        { ok: false, error: "MARKET_RESEARCH_REQUEST_INVALID" },
        { status: 400 },
      );
    }
    const parsed = startMarketResearchSchema.safeParse(body);
    if (!parsed.success) {
      return Response.json(
        {
          ok: false,
          error: "MARKET_RESEARCH_REQUEST_INVALID",
          issues: parsed.error.issues,
        },
        { status: 400 },
      );
    }

    const result = await startMarketResearchApplication({
      workspaceId: context.workspaceId,
      userId: context.userId,
      request: parsed.data,
    });

    return Response.json(
      { ok: true, ...result },
      { status: result.created ? 202 : 200 },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message === "MARKET_RESEARCH_PREMIUM_REQUIRED") {
      return Response.json(
        { ok: false, error: "MARKET_RESEARCH_PREMIUM_REQUIRED" },
        { status: 403 },
      );
    }
    if (message.includes("MARKET_RESEARCH_REQUEST_INVALID")) {
      return Response.json(
        { ok: false, error: "MARKET_RESEARCH_REQUEST_INVALID" },
        { status: 400 },
      );
    }
    if (message.includes("MARKET_RESEARCH_IDEMPOTENCY_CONFLICT")) {
      return Response.json(
        { ok: false, error: "MARKET_RESEARCH_IDEMPOTENCY_CONFLICT" },
        { status: 409 },
      );
    }
    console.error("CREATE MARKET RESEARCH ERROR:", error);
    return Response.json(
      { ok: false, error: "MARKET_RESEARCH_CREATE_FAILED" },
      { status: 500 },
    );
  }
}
