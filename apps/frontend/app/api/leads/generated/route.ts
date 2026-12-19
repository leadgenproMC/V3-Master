import { getServerContext } from "@/core/context/server-context";
import { getGeneratedLeadsApplication } from "@/features/lead-generator/application/get-generated-leads.application";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const workspaceId = url.searchParams.get("workspaceId");
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!workspaceId || !uuidRegex.test(workspaceId)) {
      return Response.json(
        { ok: false, error: "WORKSPACE_ID_INVALID" },
        { status: 400 },
      );
    }
    const context = await getServerContext(workspaceId);

    const leads = await getGeneratedLeadsApplication({
      workspaceId: context.workspaceId,
      userId: context.userId,
    });

    return Response.json({
      ok: true,
      leads,
    });
  } catch (error) {
    console.error("GET GENERATED LEADS ERROR:", error);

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
      },
    );
  }
}