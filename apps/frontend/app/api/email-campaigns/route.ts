import { getServerContext } from "@/core/context/server-context";
import { getCampaignById } from "@/core/repositories/campaigns.repository";

import {
  createEmailCampaign,
  getWorkspaceEmailCampaigns,
  getEmailCampaignByCampaignId,
} from "@/core/repositories/email-campaigns.repository";


export async function POST(
  req: Request
) {
  try {
    const context =
      await getServerContext();

    const body =
      await req.json();

    let parentCampaign: any;

    if (body.campaignId) {
      parentCampaign = await getCampaignById(body.campaignId, context.workspaceId, context.userId);

      if (
        !parentCampaign ||
        parentCampaign.workspace_id !== context.workspaceId
      ) {
        return Response.json(
          {
            ok: false,
            error: "CAMPAIGN_NOT_FOUND",
          },
          {
            status: 404,
          }
        );
      }
    }

    const campaign =
      await createEmailCampaign({
        id: crypto.randomUUID(),
        workspaceId: context.workspaceId,
        userId: context.userId,
        campaignId: body.campaignId,
        name: body.name,
        subject: body.subject,
        html: body.html,
        audience: body.audience,
        status: "draft",
        createdAt: new Date().toISOString(),
      }, undefined);

    return Response.json({
      ok: true,
      campaign,
    });

  } catch (error) {
    console.error(error);

    return Response.json(
      {
        ok: false,
        error:
          error instanceof Error
            ? error.message
            : "UNKNOWN_ERROR",
      },
      {
        status: 500,
      }
    );
  }
}


export async function GET(req: Request) {
  try {
    const context =
      await getServerContext();

    const url = new URL(req.url);
    const campaignId =
      url.searchParams.get("campaignId");

    if (campaignId) {
      const campaign =
        await getEmailCampaignByCampaignId(
          campaignId,
          context.workspaceId,
          context.userId
        );

      if (
        !campaign ||
        campaign.workspace_id !== context.workspaceId
      ) {
        return Response.json({
          ok: true,
          campaign: null,
        });
      }

      return Response.json({
        ok: true,
        campaign,
      });
    }

    const campaigns =
      await getWorkspaceEmailCampaigns(
        context.workspaceId,
        context.userId
      );

    return Response.json({
      ok: true,
      campaigns,
    });

  } catch (error) {
    console.error(error);

    return Response.json(
      {
        ok: false,
        error:
          error instanceof Error
            ? error.message
            : "UNKNOWN_ERROR",
      },
      {
        status: 500,
      }
    );
  }
}


