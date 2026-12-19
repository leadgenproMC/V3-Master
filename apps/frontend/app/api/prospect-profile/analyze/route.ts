import { getServerContext } from "@/core/context/server-context";
import { analyzeProspectApplication } from "@/features/prospect-profile/application/analyze-prospect.application";
import {
  analyzeProspectInputSchema,
} from "@/features/prospect-profile/dto/analyze-prospect.dto";

export async function POST(request: Request) {
  try {
    const { workspaceId, userId } = await getServerContext();

    const body = await request.json();

    const { leadId, question, language } =
      analyzeProspectInputSchema.parse({
        workspaceId,
        userId,
        ...body,
      });

    const result = await analyzeProspectApplication({
      workspaceId,
      leadId,
      userId,
      question,
      language,
    });

    return Response.json({
      ok: true,
      result,
    });
  } catch (error) {
    console.error(
      "POST PROSPECT PROFILE ANALYZE ERROR:",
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
        { status: 404 }
      );
    }

    if (error instanceof Error && error.message.includes("uuid")) {
      return Response.json(
        {
          ok: false,
          error: error.message,
        },
        { status: 400 }
      );
    }

    return Response.json(
      {
        ok: false,
        error:
          error instanceof Error
            ? error.message
            : "UNKNOWN_ERROR",
      },
      { status: 500 }
    );
  }
}
