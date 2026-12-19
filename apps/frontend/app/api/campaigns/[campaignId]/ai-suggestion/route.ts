import { getServerContext } from "@/core/context/server-context";
import { generateCampaignNodeContentApplication } from "@/features/campaigns/application/generate-campaign-node-content.application";
import { getCampaignByIdApplication } from "@/features/campaigns/application/get-campaigns.application";

interface CampaignAISuggestionRouteProps {
  params: Promise<{
    campaignId: string;
  }>;
}

export async function POST(
  request: Request,
  { params }: CampaignAISuggestionRouteProps
) {
  try {
    const { workspaceId, userId } = await getServerContext();
    const { campaignId } = await params;
    const body = await request.json();

    if (typeof body?.nodeId !== "string") {
      return Response.json(
        { ok: false, error: "CONTENT_NODE_REQUIRED" },
        { status: 400 }
      );
    }

    const campaign = await getCampaignByIdApplication(workspaceId, campaignId, userId);

    if (!campaign) {
      return Response.json(
        { ok: false, error: "CAMPAIGN_NOT_FOUND" },
        { status: 404 }
      );
    }

    if (!campaign.flow) {
      return Response.json(
        { ok: false, error: "CAMPAIGN_FLOW_REQUIRED" },
        { status: 409 }
      );
    }

    const language =
      typeof body?.language === "string" && body.language.trim()
        ? body.language.trim()
        : "es";

    const proposal = await generateCampaignNodeContentApplication({
      workspaceId,
      userId,
      flow: campaign.flow,
      nodeId: body.nodeId,
      instruction:
        typeof body.instruction === "string" ? body.instruction : undefined,
      language,
    });

    return Response.json({ ok: true, proposal });
  } catch (error) {
    console.error("GENERATE CAMPAIGN AI SUGGESTION ERROR", error);

    const isContentNodeError =
      error instanceof Error && error.message === "CONTENT_NODE_REQUIRED";

    return Response.json(
      {
        ok: false,
        error: isContentNodeError
          ? "CONTENT_NODE_REQUIRED"
          : "CAMPAIGN_AI_SUGGESTION_FAILED",
      },
      { status: isContentNodeError ? 400 : 500 }
    );
  }
}