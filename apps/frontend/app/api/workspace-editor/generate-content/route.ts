import { getServerContext } from "@/core/context/server-context";

import {
  generateWorkspaceEditorNodeContentApplication,
} from "@/features/workspace-editor/application/generate-workspace-editor-node-content.application";

export async function POST(request: Request) {
  try {

    const { workspaceId, userId } = await getServerContext();

    const body = await request.json();

    const { flow, nodeId, instruction, language } = body;

    if (!flow || !nodeId) {
      return Response.json(
        {
          ok: false,
          error: "FLOW_AND_NODE_REQUIRED",
        },
        {
          status: 400,
        }
      );
    }

    const proposal = await generateWorkspaceEditorNodeContentApplication({
      workspaceId,
      userId,
      flow,
      nodeId,
      instruction,
      language,
    });

    return Response.json({
      ok: true,
      proposal,
    });

  } catch (error) {

    console.error(
      "WORKSPACE_EDITOR_GENERATE_CONTENT ERROR:",
      error
    );

    return Response.json(
      {
        ok: false,
        error:
          error instanceof Error
            ? error.message
            : "CONTENT_GENERATION_FAILED",
      },
      {
        status: 500,
      }
    );
  }
}
