import { getServerContext } from "@/core/context/server-context";

import {
  getEmailCampaignById,
  updateEmailCampaign,
  deleteEmailCampaign,
} from "@/core/repositories/email-campaigns.repository";


export async function GET(
  req: Request,
  context: {
    params: Promise<{
      id: string;
    }>;
  }
) {
  try {
    const serverContext =
      await getServerContext();

    const {
      id,
    } = await context.params;

    const campaign =
      await getEmailCampaignById(
        id,
        serverContext.workspaceId,
        serverContext.userId
      );

    if (
      !campaign ||
      campaign.workspace_id !== serverContext.workspaceId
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

    return Response.json({
      ok: true,
      campaign,
    });

  } catch (error) {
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


export async function PATCH(
  req: Request,
  context: {
    params: Promise<{
      id: string;
    }>;
  }
) {
  try {
    const serverContext =
      await getServerContext();

    const {
      id,
    } = await context.params;

    const existingCampaign =
      await getEmailCampaignById(
        id,
        serverContext.workspaceId,
        serverContext.userId
      );

    if (
      !existingCampaign ||
      existingCampaign.workspace_id !== serverContext.workspaceId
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

    const body =
      await req.json();

    const campaign =
      await updateEmailCampaign(
        id,
        serverContext.workspaceId,
        serverContext.userId,
        body,
        undefined
      );

    return Response.json({
      ok: true,
      campaign,
    });

  } catch (error) {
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


export async function DELETE(
  req: Request,
  context: {
    params: Promise<{
      id: string;
    }>;
  }
) {
  try {
    const serverContext =
      await getServerContext();

    const {
      id,
    } = await context.params;

    const existingCampaign =
      await getEmailCampaignById(
        id,
        serverContext.workspaceId,
        serverContext.userId
      );

    if (
      !existingCampaign ||
      existingCampaign.workspace_id !== serverContext.workspaceId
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

    const deleted = await deleteEmailCampaign(
      id,
      serverContext.workspaceId,
      serverContext.userId,
      undefined
    );

    if (!deleted) {
      return Response.json(
        { ok: false, error: "CAMPAIGN_NOT_FOUND" },
        { status: 404 }
      );
    }

    return Response.json({
      ok: true,
    });

  } catch (error) {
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
