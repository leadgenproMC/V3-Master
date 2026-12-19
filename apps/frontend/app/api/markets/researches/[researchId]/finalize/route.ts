import { getServerContext } from "@/core/context/server-context";
import { finalizeMarketResearchApplication } from "@/features/markets/application/finalize-market-research.application";
import { z } from "zod";

interface RouteContext {
  params: Promise<{ researchId: string }>;
}

const finalizeMarketResearchBodySchema = z.object({
  provider: z.string().trim().min(1),
  result: z.record(z.string(), z.unknown()),
  sources: z.array(
    z.object({
      source_url: z.string().url(),
      title: z.string().trim().min(1),
      publisher: z.string().nullable().optional(),
      source_type: z.enum(["web", "report", "dataset", "other"]).optional(),
      published_at: z.string().nullable().optional(),
      excerpt: z.string().nullable().optional(),
    }),
  ).min(1),
}).strict();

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

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return Response.json(
        { ok: false, error: "MARKET_RESEARCH_FINALIZE_INVALID" },
        { status: 400 },
      );
    }

    const parsed = finalizeMarketResearchBodySchema.safeParse(body);
    if (!parsed.success) {
      return Response.json(
        {
          ok: false,
          error: "MARKET_RESEARCH_FINALIZE_INVALID",
          issues: parsed.error.issues,
        },
        { status: 400 },
      );
    }

    const research = await finalizeMarketResearchApplication({
      researchId: parsedId.data,
      workspaceId: context.workspaceId,
      userId: context.userId,
      provider: parsed.data.provider,
      result: parsed.data.result,
      sources: parsed.data.sources,
    });

    return Response.json({ ok: true, research }, { status: 200 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message === "MARKET_RESEARCH_PREMIUM_REQUIRED") {
      return Response.json(
        { ok: false, error: "MARKET_RESEARCH_PREMIUM_REQUIRED" },
        { status: 403 },
      );
    }
    if (message === "MARKET_RESEARCH_NOT_FOUND") {
      return Response.json(
        { ok: false, error: "MARKET_RESEARCH_NOT_FOUND" },
        { status: 404 },
      );
    }
    if (message === "MARKET_RESEARCH_NOT_PENDING") {
      return Response.json(
        { ok: false, error: "MARKET_RESEARCH_NOT_PENDING" },
        { status: 409 },
      );
    }
    if (message === "INSUFFICIENT_MARKET_QUOTA") {
      return Response.json(
        { ok: false, error: "INSUFFICIENT_MARKET_QUOTA" },
        { status: 403 },
      );
    }
    console.error("FINALIZE MARKET RESEARCH ERROR:", error);
    return Response.json(
      { ok: false, error: "MARKET_RESEARCH_FINALIZE_FAILED" },
      { status: 500 },
    );
  }
}
