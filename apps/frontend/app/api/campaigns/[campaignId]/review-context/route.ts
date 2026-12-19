import { getServerContext } from "@/core/context/server-context";
import { getCampaignByIdApplication } from "@/features/campaigns/application/get-campaigns.application";
import { MarketingCampaignReviewCustomizationAdapter } from "@/features/campaigns/adapters/marketing-campaign-review-customization.adapter";

interface ReviewContextRouteProps {
  params: Promise<{
    campaignId: string;
  }>;
}

export async function GET(
  request: Request,
  { params }: ReviewContextRouteProps
) {
  try {
    const { workspaceId, userId } = await getServerContext();
    const { campaignId } = await params;
    const nodeId = new URL(request.url).searchParams.get("nodeId");
    const campaign = await getCampaignByIdApplication(workspaceId, campaignId, userId);

    if (!campaign) {
      return Response.json(
        { ok: false, error: "CAMPAIGN_NOT_FOUND" },
        { status: 404 }
      );
    }

    const node = campaign.flow?.nodes.find((item) => item.id === nodeId);

    if (!node) {
      return Response.json(
        { ok: false, error: "CAMPAIGN_NODE_NOT_FOUND" },
        { status: 404 }
      );
    }

    const customizationAdapter =
      new MarketingCampaignReviewCustomizationAdapter();
    const customization = await customizationAdapter.getForNode({
      workspaceId,
      userId,
      node,
    });

    return Response.json({ ok: true, customization });
  } catch (error) {
    console.error("GET CAMPAIGN REVIEW CONTEXT ERROR", error);

    return Response.json(
      { ok: false, error: "ERROR_LOADING_CAMPAIGN_REVIEW_CONTEXT" },
      { status: 500 }
    );
  }
}