import {
  getServerContext,
} from "@/core/context/server-context";


import {
  createProspectWorkspaceApplication,
} from "@/features/prospect-workspace/application/create-prospect-workspace.application";

import {
  createProspectWorkspaceSchema,
} from "@/features/prospect-workspace/dto/create-prospect-workspace.dto";


export async function POST(
  request: Request
) {

  try {

    const {
      workspaceId,
      userId,
    } = await getServerContext();


    const body =
      await request.json();

    const { leadId } =
      createProspectWorkspaceSchema.parse(body);

    const result =
      await createProspectWorkspaceApplication({
        workspaceId,
        leadId,
        userId,
      });
    if (
      !result ||
      result.workspaceId !== workspaceId ||
      result.id !== leadId
    ) {
      throw new Error("PROSPECT_WORKSPACE_IDENTITY_INVALID");
    }

    return Response.json({

      ok: true,

      prospectWorkspace: result,

    });


  } catch (error) {

    console.error(
      "CREATE PROSPECT WORKSPACE ERROR",
      error
    );

    if (
      error instanceof Error &&
      error.message === "LEAD_NOT_FOUND"
    ) {
      return Response.json(
        {
          ok: false,
          error: "LEAD_NOT_FOUND",
        },
        {
          status: 404,
        }
      );
    }

    if (error instanceof Error && error.message.includes("uuid")) {
      return Response.json(
        {
          ok: false,
          error: error.message,
        },
        {
          status: 400,
        }
      );
    }

    return Response.json(
      {
        ok: false,
        error: "ERROR_CREATING_WORKSPACE",
      },
      {
        status: 500,
      }
    );

  }

}
