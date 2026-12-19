import {
  getServerContext,
} from "@/core/context/server-context";


import {
  createProspectWorkspaceService,
} from "@/features/prospect-workspace/services/create-prospect-workspace.service";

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
      await createProspectWorkspaceService(
        workspaceId,
        leadId,
        userId
      );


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
