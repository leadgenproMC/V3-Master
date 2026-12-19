import { getServerContext } from "@/core/context/server-context";
import { campaignRouteErrorResponse } from "@/features/campaigns/http/campaign-route-error";

import {
  createCampaignApplication,
} from "@/features/campaigns/application/create-campaign.application";
import type { CampaignFlow } from "@/features/campaigns/types/campaign-flow.types";
import { CampaignFlowSchema } from "@/features/campaigns/validation/campaign-flow.schema";

export async function POST(req: Request) {
  try {
    const context = await getServerContext();

    const body = await req.json();

    let parsedFlow: CampaignFlow | null = null;

    if (body.flow !== undefined && body.flow !== null) {
      const flowResult = CampaignFlowSchema.safeParse(body.flow);

      if (!flowResult.success) {
        return Response.json(
          {
            ok: false,
            error: "CAMPAIGN_FLOW_INVALID",
            issues: flowResult.error.issues,
          },
          { status: 400 }
        );
      }

      parsedFlow = flowResult.data as CampaignFlow;
    }

    if (!body.name || typeof body.name !== "string") {
      return Response.json(
        {
          ok: false,
          error: "CAMPAIGN_NAME_REQUIRED",
        },
        { status: 400 }
      );
    }

    if (!body.channel || typeof body.channel !== "string") {
      return Response.json(
        {
          ok: false,
          error: "CAMPAIGN_CHANNEL_REQUIRED",
        },
        { status: 400 }
      );
    }

    const campaign =
      await createCampaignApplication(
        context.workspaceId,
        {
          userId: context.userId,
          name: body.name,
          description: body.description,
          audience: body.audience,
          channel: body.channel,
          flow: parsedFlow,
        }
      );

    return Response.json({
      ok: true,
      campaign,
    });
  } catch (error) {
    return campaignRouteErrorResponse(
      error,
      "ERROR_CREATING_CAMPAIGN",
      "CREATE CAMPAIGN ERROR"
    );
  }
}
