import { getServerContext } from "@/core/context/server-context";
import { campaignRouteErrorResponse } from "@/features/campaigns/http/campaign-route-error";

import {
  updateCampaignApplication,
} from "@/features/campaigns/application/update-campaign.application";
import type { CampaignFlow } from "@/features/campaigns/types/campaign-flow.types";
import { CampaignFlowSchema } from "@/features/campaigns/validation/campaign-flow.schema";

import {
  deleteCampaignApplication,
} from "@/features/campaigns/application/delete-campaign.application";

interface CampaignRouteContext {
  params: Promise<{
    campaignId: string;
  }>;
}

export async function PATCH(
  req: Request,
  { params }: CampaignRouteContext
) {
  try {
    const context = await getServerContext();
    const { campaignId } = await params;

    if (!campaignId) {
      return Response.json(
        {
          ok: false,
          error: "CAMPAIGN_ID_REQUIRED",
        },
        { status: 400 }
      );
    }

    const body = await req.json();

    let parsedFlow: CampaignFlow | undefined;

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

    if (
      body.name !== undefined &&
      (
        typeof body.name !== "string" ||
        !body.name.trim()
      )
    ) {
      return Response.json(
        {
          ok: false,
          error: "CAMPAIGN_NAME_INVALID",
        },
        { status: 400 }
      );
    }

    if (
      body.channel !== undefined &&
      typeof body.channel !== "string"
    ) {
      return Response.json(
        {
          ok: false,
          error: "CAMPAIGN_CHANNEL_INVALID",
        },
        { status: 400 }
      );
    }

    const campaign =
      await updateCampaignApplication(
        context.workspaceId,
        context.userId,
        campaignId,
        {
          name:
            typeof body.name === "string"
              ? body.name.trim()
              : undefined,
          description: body.description,
          audience: body.audience,
          channel: body.channel,
          status: body.status,
          flow: parsedFlow,
        }
      );

    if (!campaign) {
      return Response.json(
        {
          ok: false,
          error: "CAMPAIGN_NOT_FOUND",
        },
        { status: 404 }
      );
    }

    return Response.json({
      ok: true,
      campaign,
    });
  } catch (error) {
    return campaignRouteErrorResponse(
      error,
      "ERROR_UPDATING_CAMPAIGN",
      "UPDATE CAMPAIGN ERROR"
    );
  }
}

export async function DELETE(
  _req: Request,
  { params }: CampaignRouteContext
) {
  try {
    const context = await getServerContext();
    const { campaignId } = await params;

    if (!campaignId) {
      return Response.json(
        {
          ok: false,
          error: "CAMPAIGN_ID_REQUIRED",
        },
        { status: 400 }
      );
    }

    const deleted =
      await deleteCampaignApplication(
        context.workspaceId,
        context.userId,
        campaignId
      );

    if (!deleted) {
      return Response.json(
        {
          ok: false,
          error: "CAMPAIGN_NOT_FOUND",
        },
        { status: 404 }
      );
    }

    return Response.json({
      ok: true,
    });
  } catch (error) {
    return campaignRouteErrorResponse(
      error,
      "ERROR_DELETING_CAMPAIGN",
      "DELETE CAMPAIGN ERROR"
    );
  }
}
